import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { runRfcLint } from '#lint/rfcLint.ts';
import { checkEscapeHatchConfig } from '../escapeHatchLintCheck.ts';

function withTempDir(run: (dir: string) => void | Promise<void>): Promise<void> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'escape-hatch-lint-'));
  return Promise.resolve(run(dir)).finally(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });
}

describe('checkEscapeHatchConfig (RFC-001-ESCAPE-HATCH)', () => {
  it('fails closed when allowedCastFiles or allowedDirs entries are added without rationale and ticket', async () => {
    await withTempDir((dir) => {
      const baseText = `export default { lint: { allowedCastFiles: ['a.ts'], structure: { allowedDirs: ['packages/a'] } } };\n`;
      const nextText = [
        'export default {',
        '  lint: {',
        "    allowedCastFiles: ['a.ts', 'hack.ts'],",
        "    structure: { allowedDirs: ['packages/a', 'packages/legacy'] },",
        '  },',
        '};',
      ].join('\n');
      fs.writeFileSync(path.join(dir, 'build-once-spa.config.ts'), nextText);

      const hits = checkEscapeHatchConfig(ts, dir, { baseText });
      assert.equal(hits.length, 2);
      assert.ok(hits.some((h) => h.includes('allowedCastFiles') && h.includes('"hack.ts"') && h.includes('RFC-001-ESCAPE-HATCH')));
      assert.ok(hits.some((h) => h.includes('allowedDirs') && h.includes('"packages/legacy"') && h.includes('RFC-001-ESCAPE-HATCH')));
    });
  });

  it('rejects ticket-only comments without rationale and passes with explicit rationale + ticket', async () => {
    await withTempDir((dir) => {
      const baseText = `export default { lint: { allowedCastFiles: ['a.ts'], structure: { allowedDirs: [] } } };\n`;
      const ticketOnly = [
        'export default {',
        '  lint: {',
        '    allowedCastFiles: [',
        "      'a.ts',",
        "      'b.ts', // #123",
        '    ],',
        '    structure: {',
        '      allowedDirs: [',
        "        // #456: Temporary legacy directory until RFC-001 split completes",
        "        'packages/legacy',",
        '      ],',
        '    },',
        '  },',
        '};',
      ].join('\n');
      fs.writeFileSync(path.join(dir, 'build-once-spa.config.ts'), ticketOnly);

      const hits = checkEscapeHatchConfig(ts, dir, { baseText });
      assert.equal(hits.length, 1);
      assert.ok(hits[0]?.includes('"b.ts"'));
    });
  });

  it('accepts added entries backed by an active .build-once/waivers.json entry and integrates into runRfcLint', async () => {
    await withTempDir(async (dir) => {
      fs.mkdirSync(path.join(dir, '.build-once'), { recursive: true });
      fs.writeFileSync(
        path.join(dir, '.build-once/waivers.json'),
        JSON.stringify({
          waivers: [{
            ruleId: 'RFC-001-ESCAPE-HATCH',
            scope: 'hack.ts',
            owner: 'bbcawodu',
            issueUrl: 'https://github.com/build-once-spa/Build-Once-SPA-Platform/issues/716',
            reason: 'Temporary boundary cast for hack.ts during migration',
            expiresAt: '2026-07-01T00:00:00Z',
          }],
        }),
      );
      fs.writeFileSync(
        path.join(dir, 'build-once-spa.config.ts'),
        "export default { lint: { allowedCastFiles: ['hack.ts'] } };\n",
      );

      const waivedHits = checkEscapeHatchConfig(ts, dir, {
        baseText: 'export default { lint: { allowedCastFiles: [] } };\n',
        now: new Date('2026-06-01T00:00:00Z'),
      });
      assert.deepEqual(waivedHits, []);

      const expiredHits = checkEscapeHatchConfig(ts, dir, {
        baseText: 'export default { lint: { allowedCastFiles: [] } };\n',
        now: new Date('2026-08-01T00:00:00Z'),
      });
      assert.equal(expiredHits.length, 1);

      const lintReport = await runRfcLint({ rootDir: dir, skipWaivers: true });
      assert.equal(lintReport.ok, true);
    });
  });
});
