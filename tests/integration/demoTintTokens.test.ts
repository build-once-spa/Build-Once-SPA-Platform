import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

const EXAMPLES_DIR = path.resolve(import.meta.dirname, '../../examples');
const SKIP_DIRS = new Set(['node_modules', 'dist', 'dist-lib', 'dist-demo']);
const BARE_WHITE_ALPHA = /rgba\(\s*255\s*,\s*255\s*,\s*255\s*,\s*[0-9.]+\s*\)/g;

function listSources(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;

    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) listSources(full, out);
    else if (/\.(ts|css|html)$/.test(entry.name) && !entry.name.endsWith('.d.ts')) out.push(full);
  }

  return out;
}

/** Token definitions, light-theme overrides and fixed-dark canvas strokes are legitimate literals. */
function isExemptLine(line: string): boolean {
  return line.trim().startsWith('--') || line.includes('ctx.') || line.includes('data-theme="light"');
}

function findBareLiterals(file: string): string[] {
  const hits: string[] = [];
  const lines = fs.readFileSync(file, 'utf8').split('\n');

  lines.forEach((line, i) => {
    if (isExemptLine(line)) return;

    for (const match of line.matchAll(BARE_WHITE_ALPHA)) {
      const before = line.slice(0, match.index);
      if (!/var\(--[a-z0-9-]+,\s*$/.test(before)) hits.push(`${path.relative(EXAMPLES_DIR, file)}:${i + 1}`);
    }
  });

  return hits;
}

describe('examples tint tokens (theme-safe white-alpha literals)', () => {
  it('should have 0 bare rgba(255,255,255,a) literals outside token definitions', () => {
    const hits = listSources(EXAMPLES_DIR).flatMap(findBareLiterals);
    assert.deepEqual(hits, []);
  });
});
