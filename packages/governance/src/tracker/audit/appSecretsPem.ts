import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/** Default owner-only (`0700`) directory for local GitHub App PEM keys outside `~/Downloads`. */
export const getDefaultKeyVaultDir = (homeDir = os.homedir()): string => {
  return path.join(homeDir, '.config', 'build-once-spa', 'keys');
};

/** Finds the newest `.pem` file across ordered directories (vault first, then `~/Downloads`). */
export const findLatestPemFile = (
  searchDirs: readonly string[] = [getDefaultKeyVaultDir(), path.join(os.homedir(), 'Downloads')],
): string | null => {
  for (const dir of searchDirs) {
    if (!fs.existsSync(dir)) continue;

    const candidates = fs
      .readdirSync(dir)
      .filter((name) => name.toLowerCase().endsWith('.pem'))
      .map((name) => {
        const fullPath = path.join(dir, name);
        return { fullPath, mtimeMs: fs.statSync(fullPath).mtimeMs };
      })
      .sort((a, b) => b.mtimeMs - a.mtimeMs);

    if (candidates[0]) return candidates[0].fullPath;
  }

  return null;
};

/** Moves a PEM private key file into the `0700`/`0600` key vault directory. */
export const relocateKeyToVault = (sourcePemPath: string, vaultDir: string, pemContent: string): string => {
  fs.mkdirSync(vaultDir, { recursive: true, mode: 0o700 });
  fs.chmodSync(vaultDir, 0o700);
  const destPath = path.join(vaultDir, path.basename(sourcePemPath));
  if (path.resolve(destPath) === path.resolve(sourcePemPath)) {
    fs.chmodSync(destPath, 0o600);
    return destPath;
  }

  fs.writeFileSync(destPath, pemContent, { encoding: 'utf8', mode: 0o600 });
  fs.chmodSync(destPath, 0o600);
  fs.unlinkSync(sourcePemPath);

  return destPath;
};
