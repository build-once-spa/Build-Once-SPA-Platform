import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const SRC_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TEST_FILE_RE = /(?:^|\/)(?:__tests__|tests)\/|\.(?:test|spec)\.[cm]?[jt]sx?$|\.d\.ts$/;
const SOURCE_EXT_RE = /\.[cm]?[jt]sx?$/;
const STATIC_TS_IMPORT_RE = /^\s*import\s+(?!type\b)(?:[^'"]*from\s+)?['"]typescript['"]/m;

const collectNonTestSourceFiles = (rootDir: string): string[] => {
  const files: string[] = [];

  const walk = (currentDir: string): void => {
    for (const entry of fs.readdirSync(currentDir, { withFileTypes: true })) {
      const fullPath = path.join(currentDir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name !== '__tests__' && entry.name !== 'tests') walk(fullPath);
        continue;
      }
      if (!entry.isFile() || !SOURCE_EXT_RE.test(entry.name)) continue;
      const relPath = path.relative(rootDir, fullPath).replace(/\\/g, '/');
      if (!TEST_FILE_RE.test(relPath)) files.push(fullPath);
    }
  };

  walk(rootDir);
  return files.sort();
};

describe('optional peer typescript', () => {
  it('has zero static non-type imports of typescript in non-test governance source files', () => {
    const sourceFiles = collectNonTestSourceFiles(SRC_ROOT);
    assert.ok(sourceFiles.length > 0, 'Expected non-test source files under packages/governance/src');

    const offenders: string[] = [];
    for (const filePath of sourceFiles) {
      const content = fs.readFileSync(filePath, 'utf8');
      if (STATIC_TS_IMPORT_RE.test(content)) {
        offenders.push(path.relative(SRC_ROOT, filePath).replace(/\\/g, '/'));
      }
    }

    assert.deepEqual(offenders, [], `Static non-type typescript imports found: ${offenders.join(', ')}`);
  });
});
