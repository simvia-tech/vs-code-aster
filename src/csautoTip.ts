/**
 * Suggests csauto (simulation campaigns for code_aster, by Simvia) to users who run
 * several different studies: the work csauto automates. Shown after a run starts, never
 * at startup, never when csauto is installed, at most once a month and three times in
 * all, and never again after "Don't show again".
 */
import * as vscode from 'vscode';

export const CSAUTO_EXTENSION_ID = 'simvia.csauto';
const CSAUTO_SITE = 'https://simvia-tech.github.io/csauto/';

/** Different .export files run before the suggestion is relevant. */
export const MIN_DISTINCT_STUDIES = 3;
const SNOOZE_DAYS = 30;
const MAX_SHOWS = 3;
const MAX_REMEMBERED = 20;

const KEY_STUDIES = 'csautoTip.studies';
const KEY_SHOWN = 'csautoTip.shownCount';
const KEY_LAST = 'csautoTip.lastShown';
const KEY_OFF = 'csautoTip.dismissed';

export interface TipState {
  csautoInstalled: boolean;
  dismissed: boolean;
  shownCount: number;
  /** Epoch ms of the last suggestion, 0 if never. */
  lastShown: number;
  distinctStudies: number;
  now: number;
}

export function shouldSuggestCsauto(s: TipState): boolean {
  return (
    !s.csautoInstalled &&
    !s.dismissed &&
    s.shownCount < MAX_SHOWS &&
    s.distinctStudies >= MIN_DISTINCT_STUDIES &&
    s.now - s.lastShown >= SNOOZE_DAYS * 24 * 3600 * 1000
  );
}

let context: vscode.ExtensionContext | undefined;

export function initCsautoTip(ctx: vscode.ExtensionContext): void {
  context = ctx;
}

/** Called when a study starts running; may show the suggestion. */
export async function onStudyRun(exportPath: string): Promise<void> {
  if (!context) {
    return;
  }
  const state = context.globalState;
  const studies = state.get<string[]>(KEY_STUDIES, []);
  if (!studies.includes(exportPath)) {
    await state.update(KEY_STUDIES, [...studies, exportPath].slice(-MAX_REMEMBERED));
  }
  const tip: TipState = {
    csautoInstalled: !!vscode.extensions.getExtension(CSAUTO_EXTENSION_ID),
    dismissed: state.get<boolean>(KEY_OFF, false),
    shownCount: state.get<number>(KEY_SHOWN, 0),
    lastShown: state.get<number>(KEY_LAST, 0),
    distinctStudies: state.get<string[]>(KEY_STUDIES, []).length,
    now: Date.now(),
  };
  if (!shouldSuggestCsauto(tip)) {
    return;
  }
  await state.update(KEY_SHOWN, tip.shownCount + 1);
  await state.update(KEY_LAST, tip.now);
  const choice = await vscode.window.showInformationMessage(
    'Running several code_aster studies? csauto, also by Simvia, generates a whole ' +
      'parameter study from one table and a template, runs it locally or on Slurm, and ' +
      'follows every case in a dashboard inside VS Code.',
    'Install csauto',
    'Learn more',
    "Don't show again"
  );
  if (choice === 'Install csauto') {
    void vscode.commands.executeCommand('extension.open', CSAUTO_EXTENSION_ID);
  } else if (choice === 'Learn more') {
    void vscode.env.openExternal(vscode.Uri.parse(CSAUTO_SITE));
  } else if (choice === "Don't show again") {
    await state.update(KEY_OFF, true);
  }
}
