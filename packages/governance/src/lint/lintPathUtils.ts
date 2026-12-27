import fs from 'node:fs';
import path from 'node:path';

/** Recursively collects non-declaration `.ts` files under `dir` while skipping `skipDirs`. */
export function collectTsFiles(dir: string, skipDirs: ReadonlySet<string>, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (skipDirs.has(entry.name)) continue;

    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collectTsFiles(full, skipDirs, out);
    else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.d.ts')) out.push(full);
  }

  return out;
}

/** Returns true when a normalized relative path resides inside one of the named folders. */
export function matchesAnyFolder(relPath: string, folders: readonly string[]): boolean {
  return folders.some((folder) => relPath.includes(`/${folder}/`) || relPath.startsWith(`${folder}/`));
}

/** Returns true when a normalized relative path matches any allowlisted filename or trailing path segment. */
export function isAllowedLintFile(relPath: string, allowedSet: ReadonlySet<string>): boolean {
  const norm = relPath.replace(/\\/g, '/');
  const base = path.basename(norm);
  const tailTwo = norm.split('/').slice(-2).join('/');

  return allowedSet.has(base) || allowedSet.has(norm) || allowedSet.has(tailTwo);
}
