import { PACKAGE_MANIFEST_FILENAME } from '@build-once-spa/contracts/projectFiles';
import fs from 'node:fs';
import path from 'node:path';

const UNSAFE_WIN_CMD_CHARS = /[\r\n"&|<>^%]/;

/** Reads `scripts` from `cwd/package.json` if present, returning a parse error if invalid JSON. */
export const readPackageScripts = (cwd: string): { readonly scripts: Record<string, string>; readonly error?: string } => {
  const pkgPath = path.join(cwd, PACKAGE_MANIFEST_FILENAME);
  if (!fs.existsSync(pkgPath)) return { scripts: {} };

  try {
    const parsed: unknown = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return { scripts: {} };
    }

    const rawScripts: unknown = Reflect.get(parsed, 'scripts');
    if (typeof rawScripts !== 'object' || rawScripts === null || Array.isArray(rawScripts)) {
      return { scripts: {} };
    }

    const scripts: Record<string, string> = {};
    for (const [key, val] of Object.entries(rawScripts)) {
      if (typeof val === 'string') scripts[key] = val;
    }

    return { scripts };
  } catch (err) {
    return {
      scripts: {},
      error: `Failed to parse package.json at ${pkgPath}: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
};

/** Builds a cross-platform `npm run <scriptName>` invocation. */
export const buildNpmInvocation = (scriptName: string): { readonly command: string; readonly args: readonly string[] } => {
  if (process.platform === 'win32') {
    if (UNSAFE_WIN_CMD_CHARS.test(scriptName)) {
      throw new Error(`Refusing unsafe npm script name on Windows: "${scriptName}".`);
    }
    return {
      command: 'cmd.exe', args: [
        '/d',
        '/s',
        '/c',
        'npm',
        'run',
        scriptName,
      ]
    };
  }
  return { command: 'npm', args: ['run', scriptName] };
};

/** Returns true if `absPath` exists and is a regular file. */
export const isRegularFile = (absPath: string): boolean => fs.existsSync(absPath) && fs.statSync(absPath).isFile();

/** Verifies `absPath` is a regular file and executable on POSIX platforms. */
export const assertExecutable = (absPath: string, rawTarget: string): string | null => {
  if (!isRegularFile(absPath)) return `Executable target "${rawTarget}" does not exist as a file in ${path.dirname(absPath)}.`;
  if (process.platform !== 'win32') {
    try {
      fs.accessSync(absPath, fs.constants.X_OK);
    } catch {
      return `Executable target "${rawTarget}" is not executable (missing execute permission).`;
    }
  }
  return null;
};
