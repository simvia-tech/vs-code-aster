/**
 * Main entry point for the Code-Aster VS Code extension.
 * Handles activation, command registration, and integration with the mesh viewer and export dialog.
 */
import * as vscode from 'vscode';
import * as path from 'path';

import { VisuManager } from './VisuManager';
import { ExportEditor } from './ExportEditor';
import { ExportFormatter } from './ExportFormatter';
import { CommFormatter } from './CommFormatter';
import { installRuffWithProgress, runSetupProbes } from './SetupOnboarding';
import { locateCodeAsterInstall } from './LocateInstall';
import { registerSidebar } from './SidebarView';
import { RunAster } from './RunAster';
import { LspServer } from './LspServer';
import { initPythonDiscovery } from './PythonEnv';
import { initCsautoTip } from './csautoTip';
import { StatusBar } from './StatusBar';
import { CaveStatusBar } from './CaveStatusBar';
import { activateMedLanguageSync } from './MedLanguageSync';
import { MedEditorProvider, STATIC_MED_EXTS } from './MedEditorProvider';
import { activateMedAutoDetect, isExtensionConfigured, openAsMedMesh } from './MedAutoDetect';
import { setTelemetryContext } from './telemetry';
import { clearCatalogCache, getCatalogChannel, getCatalogInfo } from './CatalogResolver';
import { StudyGenerator } from './StudyGenerator';
import { registerStudyValidation } from './StudyValidation';

/**
 * Main activation function for the extension. Registers all commands.
 *
 * @param context The VS Code extension context.
 */
export async function activate(context: vscode.ExtensionContext) {
  // Set up telemetry context
  setTelemetryContext(context);
  initCsautoTip(context);

  // First: the setup checks and the language server need to know which Python to run.
  await initPythonDiscovery(context);

  // Set up diagnostics collection for code-aster output parsing
  const diagnosticCollection = vscode.languages.createDiagnosticCollection('code-aster');
  RunAster.init(diagnosticCollection);
  context.subscriptions.push(diagnosticCollection);

  const runaster = vscode.commands.registerCommand('vs-code-aster.run-aster', () => {
    RunAster.runCodeAster();
  });

  const createExportDoc = vscode.commands.registerCommand('vs-code-aster.exportDoc', () => {
    ExportEditor.initExportEditor();
  });

  const generateStudy = vscode.commands.registerCommand('vs-code-aster.generateStudy', () => {
    StudyGenerator.run(context);
  });

  registerStudyValidation(context);

  context.subscriptions.push(
    vscode.languages.registerDocumentFormattingEditProvider(
      { language: 'export' },
      new ExportFormatter()
    )
  );

  const commFormatter = new CommFormatter(context);
  context.subscriptions.push(
    vscode.languages.registerDocumentFormattingEditProvider({ language: 'comm' }, commFormatter),
    vscode.languages.registerDocumentRangeFormattingEditProvider(
      { language: 'comm' },
      commFormatter
    )
  );

  // Run the full setup chain (Python deps → ruff → Docker → cave → image)
  // the first time a .comm or .export file is opened. Each step is opt-in
  // via toast; "Don't ask again" answers persist in globalState.
  const ASTER_LANGS = new Set(['comm', 'export']);
  context.subscriptions.push(
    vscode.workspace.onDidOpenTextDocument((doc) => {
      if (ASTER_LANGS.has(doc.languageId)) {
        void runSetupProbes(context);
      }
    })
  );
  for (const doc of vscode.workspace.textDocuments) {
    if (ASTER_LANGS.has(doc.languageId)) {
      void runSetupProbes(context);
      break;
    }
  }
  const sidebar = registerSidebar(context);
  context.subscriptions.push(
    // Internal (sidebar Setup row): no palette entry.
    vscode.commands.registerCommand('vs-code-aster.installRuff', async () => {
      await installRuffWithProgress(context);
      sidebar.refresh();
    }),
    vscode.commands.registerCommand('vs-code-aster.runSetup', async () => {
      await runSetupProbes(context, { force: true });
      sidebar.refresh();
    }),
    vscode.commands.registerCommand('vs-code-aster.locateInstall', async () => {
      await locateCodeAsterInstall();
      sidebar.refresh();
    })
  );

  const createMesh = vscode.commands.registerCommand('vs-code-aster.meshViewer', () => {
    VisuManager.instance.createOrShowMeshViewer();
  });

  await LspServer.instance.start(context);
  // A new interpreter (set by hand or by the setup) takes effect without a manual restart.
  context.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration('vs-code-aster.pythonExecutablePath')) {
        void LspServer.instance.restart();
      }
    })
  );
  const lspServer = vscode.commands.registerCommand('vs-code-aster.restartLSPServer', async () => {
    LspServer.instance.restart();
  });

  const showCatalogInfo = vscode.commands.registerCommand(
    'vs-code-aster.showCatalogInfo',
    async () => {
      const info = await getCatalogInfo();
      const choice = await vscode.window.showInformationMessage(
        info,
        { modal: true },
        'Show log',
        'Clear cache & restart LSP'
      );
      if (choice === 'Show log') {
        getCatalogChannel().show();
      } else if (choice === 'Clear cache & restart LSP') {
        clearCatalogCache();
        await LspServer.instance.restart();
      }
    }
  );
  context.subscriptions.push(showCatalogInfo);

  StatusBar.instance.activate(context);
  CaveStatusBar.instance.activate(context);

  activateMedLanguageSync(context);

  // Register the custom editor for .med/.mmed/.rmed files so they open
  // directly in the mesh viewer instead of the binary text editor.
  context.subscriptions.push(MedEditorProvider.register(context));

  // Auto-detect MED files by HDF5 magic bytes, and offer to add their
  // extension to the list — avoids having to edit settings manually.
  activateMedAutoDetect(context);

  const addToMedExtensions = vscode.commands.registerCommand(
    'vs-code-aster.addToMedExtensions',
    async (resource?: vscode.Uri) => {
      const uri =
        resource instanceof vscode.Uri ? resource : vscode.window.activeTextEditor?.document.uri;
      if (!uri) {
        vscode.window.showWarningMessage('No file to open as MED mesh.');
        return;
      }
      await openAsMedMesh(uri);
    }
  );
  context.subscriptions.push(addToMedExtensions);

  // For user-configured numeric MED extensions (e.g. .71, .72), VS Code
  // opens them as text (our customEditors selectors are static). We listen
  // for new tabs and, if a tab points at a file whose extension is in the
  // configured MED list, close the text tab and open with the mesh viewer.
  // We match against `medFileExtensions` directly (rather than
  // `languageId === 'med'`) because `files.associations` updates are applied
  // lazily by VS Code — relying on language ID would require a window reload.
  const redirectTextTabToViewer = async (tab: vscode.Tab): Promise<void> => {
    if (!(tab.input instanceof vscode.TabInputText)) {
      return;
    }
    const uri = tab.input.uri;
    if (uri.scheme !== 'file') {
      return;
    }
    const ext = path.extname(uri.fsPath).toLowerCase();
    if (STATIC_MED_EXTS.has(ext)) {
      return;
    }
    if (!isExtensionConfigured(ext)) {
      return;
    }

    // Close the text tab first so we don't end up with two tabs for the
    // same file (text + custom editor).
    await vscode.window.tabGroups.close(tab);
    await vscode.commands.executeCommand('vscode.openWith', uri, MedEditorProvider.viewType);
  };

  context.subscriptions.push(
    vscode.window.tabGroups.onDidChangeTabs((event) => {
      for (const tab of event.opened) {
        void redirectTextTabToViewer(tab);
      }
    })
  );

  // Handle the case where VS Code restored a text tab at startup for a file
  // whose extension was added to the MED list in a previous session.
  const activeTab = vscode.window.tabGroups.activeTabGroup?.activeTab;
  if (activeTab) {
    void redirectTextTabToViewer(activeTab);
  }

  context.subscriptions.push(runaster);
  context.subscriptions.push(createExportDoc);
  context.subscriptions.push(generateStudy);
  context.subscriptions.push(createMesh);
  context.subscriptions.push(lspServer);

  // Small handle exposed via `extension.exports` for integration tests.
  return { lspServer: LspServer.instance };
}

export function deactivate(): Thenable<void> | undefined {
  return LspServer.instance.deactivate();
}
