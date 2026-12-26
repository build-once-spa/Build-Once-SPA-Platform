import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  checkSiblingRepoPaths,
  DEFAULT_SIBLING_PATHS_CONFIG,
  runRfcLint,
} from '../lint/index.ts';

function makeFixtureRepo(files: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-sibling-path-'));
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(dir, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content, 'utf8');
  }
  return dir;
}

test('detects relative sibling-repo executable and import paths', () => {
  const root = makeFixtureRepo({
    'scripts/verify.mjs': "execFileSync('node', ['../../build-once-spa-platform/packages/governance/bin/cli.mjs']);\n",
    '.github/workflows/ci.yml': 'run: node ../engineering-rfcs/scripts/check.mjs\n',
  });

  const hits = checkSiblingRepoPaths(root, DEFAULT_SIBLING_PATHS_CONFIG);
  assert.equal(hits.length, 2);
  assert.equal(hits[0]?.file, '.github/workflows/ci.yml');
  assert.equal(hits[0]?.line, 1);
  assert.equal(hits[1]?.file, 'scripts/verify.mjs');
});

test('detects absolute workstation paths referencing sibling repos', () => {
  const root = makeFixtureRepo({
    'config.json': '{ "bin": "/Users/dev/workspace/shared-browser-client-components/dist/cli.js" }\n',
    'scripts/win.mjs': String.raw`const p = "C:\Users\dev\engineering-rfcs\rules\rfc-manifest.json";` + '\n',
  });

  const hits = checkSiblingRepoPaths(root, DEFAULT_SIBLING_PATHS_CONFIG);
  assert.equal(hits.length, 2);
  assert.equal(hits[0]?.file, 'config.json');
  assert.equal(hits[1]?.file, 'scripts/win.mjs');
});

test('honors allowedFiles and excluded test/fixture/changelog globs', () => {
  const root = makeFixtureRepo({
    'scripts/allowed.mjs': "const p = '../ai-context/skills/rfc-001-audit';\n",
    'src/__tests__/fixture.test.ts': "const p = '../engineering-rfcs/rules/rfc-manifest.json';\n",
    'scripts/clean.ts': 'export const ok = 1;\n',
  });

  const hits = checkSiblingRepoPaths(root, {
    ...DEFAULT_SIBLING_PATHS_CONFIG,
    allowedFiles: ['scripts/allowed.mjs'],
  });
  assert.equal(hits.length, 0);
});

test('runRfcLint enforces siblingPaths by default and warns only in audit mode', async () => {
  const root = makeFixtureRepo({
    'scripts/bad.mjs': "import '../build-once-spa-platform/packages/governance/bin/cli.mjs';\n",
  });

  const enforced = await runRfcLint({ rootDir: root });
  assert.equal(enforced.ok, false);
  assert.equal(enforced.violations.length, 1);
  assert.match(enforced.violations[0] ?? '', /hardcoded sibling-repo path/);

  const audited = await runRfcLint({
    rootDir: root,
    siblingPaths: { ...DEFAULT_SIBLING_PATHS_CONFIG, mode: 'audit' },
  });
  assert.equal(audited.ok, true);
  assert.equal(audited.violations.length, 0);
  assert.equal(audited.warnings?.length, 1);
});
