import * as vscode from 'vscode';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { spawn } from 'child_process';

/** Oldest Python the bundled libraries support (attrs and cattrs require 3.10). */
export const MIN_PYTHON: [number, number] = [3, 10];

export interface RunResult {
  code: number;
  stdout: string;
  stderr: string;
}

export function runProc(cmd: string, args: string[], timeoutMs = 60_000): Promise<RunResult> {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    const timer = setTimeout(() => child.kill('SIGKILL'), timeoutMs);
    child.stdout.on('data', (d) => (stdout += d.toString()));
    child.stderr.on('data', (d) => (stderr += d.toString()));
    child.on('error', (err) => {
      clearTimeout(timer);
      resolve({ code: -1, stdout, stderr: stderr + String(err) });
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ code: code ?? -1, stdout, stderr });
    });
  });
}

/** Query an interpreter's (major, minor) version, or null if it can't be run. */
export async function pythonVersion(python: string): Promise<[number, number] | null> {
  const r = await runProc(
    python,
    ['-c', 'import sys;print(sys.version_info[0], sys.version_info[1])'],
    5_000
  );
  if (r.code !== 0) {
    return null;
  }
  const m = r.stdout.trim().match(/^(\d+)\s+(\d+)/);
  return m ? [Number(m[1]), Number(m[2])] : null;
}

/** True when the bundled language server libraries run on this version. */
export function isSupportedPython(v: [number, number] | null): boolean {
  return !!v && (v[0] > MIN_PYTHON[0] || (v[0] === MIN_PYTHON[0] && v[1] >= MIN_PYTHON[1]));
}

/** Interpreters to try, as [command, leading args]. `py -3` is the Windows launcher. */
function pythonCandidates(platform = process.platform): [string, string[]][] {
  if (platform === 'win32') {
    return [
      ['py', ['-3']],
      ['python', []],
      ['python3', []],
    ];
  }
  const versioned: [string, string[]][] = [];
  for (let minor = 14; minor >= MIN_PYTHON[1]; minor--) {
    versioned.push([`python3.${minor}`, []]);
  }
  return [['python3', []], ['python', []], ...versioned];
}

/**
 * Finds a Python the language server can run on (3.10 or later) and returns the full path
 * of its executable, or undefined. The Microsoft Store placeholder on Windows fails to run
 * the probe, so it is skipped.
 */
export async function discoverPython(): Promise<string | undefined> {
  const probe = 'import sys;print(sys.version_info[0], sys.version_info[1], sys.executable)';
  for (const [cmd, leading] of pythonCandidates()) {
    const r = await runProc(cmd, [...leading, '-c', probe], 5_000);
    const m = r.code === 0 ? r.stdout.trim().match(/^(\d+) (\d+) (.+)$/) : null;
    if (m && isSupportedPython([Number(m[1]), Number(m[2])])) {
      return m[3].trim();
    }
  }
  return undefined;
}

let discoveredPython: string | undefined;

/**
 * Looks for a Python once per session, before the language server starts, unless the
 * user set one or the managed venv of earlier versions exists (both keep precedence).
 */
export async function initPythonDiscovery(context: vscode.ExtensionContext): Promise<void> {
  if (userHasCustomPython() || fs.existsSync(managedVenvPython(context))) {
    return;
  }
  discoveredPython = await discoverPython();
}

/**
 * Resolve the Python interpreter the extension runs. Order:
 *   1. user-set `vs-code-aster.pythonExecutablePath` (anything other than
 *      the literal default `python3`),
 *   2. the managed venv at `<globalStorageUri>/.venv` (created by the setup),
 *   3. the Python found by `initPythonDiscovery` (3.10 or later),
 *   4. `python3`, so a missing Python fails with a clear "not found".
 */
export function resolvePythonExecutable(context: vscode.ExtensionContext): string {
  const config = vscode.workspace.getConfiguration('vs-code-aster');
  const userSetting = (config.get<string>('pythonExecutablePath') || '').trim();
  if (userSetting && userSetting !== 'python3') {
    return userSetting;
  }
  const managed = managedVenvPython(context);
  if (managed && fs.existsSync(managed)) {
    return managed;
  }
  return discoveredPython ?? 'python3';
}

export function managedVenvDir(context: vscode.ExtensionContext): string {
  return path.join(context.globalStorageUri.fsPath, '.venv');
}

export function managedVenvPython(context: vscode.ExtensionContext): string {
  const dir = managedVenvDir(context);
  return process.platform === 'win32'
    ? path.join(dir, 'Scripts', 'python.exe')
    : path.join(dir, 'bin', 'python');
}

/**
 * "Has the user explicitly chosen an interpreter?" Used to decide
 * whether auto-installing into a managed venv would override their
 * choice.
 */
export function userHasCustomPython(): boolean {
  const userSetting = (
    vscode.workspace.getConfiguration('vs-code-aster').get<string>('pythonExecutablePath') || ''
  ).trim();
  return userSetting !== '' && userSetting !== 'python3';
}

export interface PythonProbe {
  python: string;
  version: [number, number] | null;
  /** The language server runs on it (3.10 or later). */
  supported: boolean;
}

/** The interpreter the extension uses and whether the language server can run on it. */
export async function probePython(context: vscode.ExtensionContext): Promise<PythonProbe> {
  const python = resolvePythonExecutable(context);
  const version = await pythonVersion(python);
  return { python, version, supported: isSupportedPython(version) };
}

/** Probe ruff via the configured interpreter. Reused by CommFormatter. */
export async function probeRuff(context: vscode.ExtensionContext): Promise<boolean> {
  const python = resolvePythonExecutable(context);
  const r = await runProc(python, ['-m', 'ruff', '--version'], 5_000);
  return r.code === 0;
}

async function findBootstrapPython(): Promise<string | null> {
  return (await discoverPython()) ?? null;
}

/**
 * Create the managed venv if missing. Returns the absolute path of the
 * venv's Python interpreter, or null on failure.
 */
export async function ensureManagedVenv(context: vscode.ExtensionContext): Promise<string | null> {
  const venvPython = managedVenvPython(context);
  if (fs.existsSync(venvPython)) {
    return venvPython;
  }
  fs.mkdirSync(context.globalStorageUri.fsPath, { recursive: true });
  const bootstrap = await findBootstrapPython();
  if (!bootstrap) {
    return null;
  }
  const r = await runProc(bootstrap, ['-m', 'venv', managedVenvDir(context)], 60_000);
  if (r.code !== 0) {
    return null;
  }
  return fs.existsSync(venvPython) ? venvPython : null;
}

/** Install ruff into the same interpreter the LSP uses. */
export async function installRuff(
  context: vscode.ExtensionContext,
  progress: vscode.Progress<{ message?: string }>
): Promise<{ ok: boolean; error?: string }> {
  // Make sure we have a venv to install into; otherwise share the user's.
  if (!userHasCustomPython()) {
    const venv = await ensureManagedVenv(context);
    if (!venv) {
      return { ok: false, error: 'Managed venv unavailable.' };
    }
  }
  const python = resolvePythonExecutable(context);
  progress.report({ message: `${python} -m pip install ruff` });
  let r = await runProc(python, ['-m', 'pip', 'install', 'ruff'], 120_000);
  if (r.code !== 0 && /externally[- ]managed/i.test(r.stderr)) {
    r = await runProc(python, ['-m', 'pip', 'install', '--user', 'ruff'], 120_000);
  }
  if (r.code !== 0) {
    return {
      ok: false,
      error: r.stderr.trim().split('\n').slice(-1)[0] || `pip exit ${r.code}`,
    };
  }
  return { ok: true };
}

/** Used by readme-style messaging. Hides $HOME for prettier display. */
export function prettyPath(p: string): string {
  const home = os.homedir();
  return p.startsWith(home) ? '~' + p.slice(home.length) : p;
}
