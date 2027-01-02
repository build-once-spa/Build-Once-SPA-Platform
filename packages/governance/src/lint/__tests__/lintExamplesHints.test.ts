import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { collectLintRemediationHints } from '../lintExamplesHints.ts';
import { runRfcLint } from '../rfcLint.ts';

describe('collectLintRemediationHints & rfcLint remediationHints', () => {
  it('maps AST violations and explicit RFC IDs to deduplicated examplesRef hints offline', () => {
    const hints = collectLintRemediationHints([
      'src/a.ts:1: explicit any keyword is forbidden',
      'src/b.ts:4: explicit any keyword is forbidden',
      'src/c.ts:2: forbidden ts suppression directive',
      'src/d.ts:1: missing mirrored unit test (RFC-001-GRANULAR-COLOCATED-UNIT-TESTS)',
    ]);

    assert.equal(hints.length, 3);
    assert.equal(hints[0]?.ruleId, 'RFC-001-TS-NO-ANY');
    assert.equal(hints[0]?.examplesRef, 'examples/rfc-001.md#rfc-001-ts-no-any');
    assert.equal(hints[1]?.ruleId, 'RFC-001-TS-NO-SUPPRESSION');
    assert.equal(hints[2]?.ruleId, 'RFC-001-GRANULAR-COLOCATED-UNIT-TESTS');
  });

  it('maps no-inline-ui-copy and no-repeated-config-defaults to canonical RFC rule IDs', () => {
    const hints = collectLintRemediationHints([
      'src/ui.ts:3: [no-inline-ui-copy] Inline UI copy "Save" in button',
      'src/cfg.ts:7: [no-repeated-config-defaults] Repeated number literal 5000 across 2 files',
    ]);

    assert.equal(hints.length, 2);
    assert.equal(hints[0]?.ruleId, 'RFC-005-TYPED-UI-COPY-CATALOGS');
    assert.equal(hints[0]?.examplesRef, 'examples/rfc-005.md#rfc-005-typed-ui-copy-catalogs');
    assert.equal(hints[1]?.ruleId, 'RFC-001-CANONICAL-CONFIG-DEFAULTS');
    assert.equal(hints[1]?.examplesRef, 'examples/rfc-001.md#rfc-001-canonical-config-defaults');
  });

  it('prefers local manifest examplesRef overrides when rules/rfc-manifest.json exists', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-lint-hints-'));
    try {
      fs.mkdirSync(path.join(dir, 'rules'), { recursive: true });
      fs.writeFileSync(
        path.join(dir, 'rules/rfc-manifest.json'),
        JSON.stringify({
          rules: [{
            id: 'RFC-001-TS-NO-ANY',
            astRule: 'no-any',
            examplesRef: 'custom/examples.md#no-any',
            fixSuggestion: 'Custom unknown guard.',
          }],
        }),
      );

      const hints = collectLintRemediationHints(['src/a.ts:1: explicit any keyword is forbidden'], dir);
      assert.equal(hints.length, 1);
      assert.equal(hints[0]?.examplesRef, 'custom/examples.md#no-any');
      assert.equal(hints[0]?.fixSuggestion, 'Custom unknown guard.');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('attaches remediationHints to runRfcLint only when violations are present', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-rfc-lint-hints-'));
    try {
      fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'src/clean.ts'), 'export const add = (a: number, b: number): number => a + b;\n');
      const cleanReport = await runRfcLint({ rootDir: dir });
      assert.equal(cleanReport.ok, true);
      assert.equal(cleanReport.remediationHints, undefined);

      fs.writeFileSync(path.join(dir, 'src/bad.ts'), 'export const val: any = 1;\n');
      const dirtyReport = await runRfcLint({ rootDir: dir });
      assert.equal(dirtyReport.ok, false);
      assert.ok((dirtyReport.remediationHints?.length ?? 0) > 0);
      assert.equal(dirtyReport.remediationHints?.[0]?.ruleId, 'RFC-001-TS-NO-ANY');
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
