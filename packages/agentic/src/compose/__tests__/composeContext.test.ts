import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { composeContext, sanitizeWorkstationPaths } from '../composeContext.ts';

describe('composeContext', () => {
  it('writes deterministic byte-identical Markdown + manifest and sanitizes workstation paths', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'compose-ctx-'));
    const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'compose-out-'));
    const outFile = path.join(outDir, 'composed.md');
    const manFile = path.join(outDir, 'composed.manifest.json');
    try {
      const sampleUserPath = ['', 'Users', 'demo-dev', 'repo'].join('/');
      fs.mkdirSync(path.join(dir, '.ai', 'modules'), { recursive: true });
      fs.writeFileSync(path.join(dir, '.ai', 'core.md'), `# Core\nPath ref: ${sampleUserPath}\n`, 'utf8');
      fs.writeFileSync(path.join(dir, '.ai', 'modules', 'm1.md'), '---\ndescription: Mod 1\n---\n<!-- rule:RFC-001-A -->\nRule A text\n', 'utf8');
      fs.writeFileSync(path.join(dir, 'build-once-spa.config.json'), JSON.stringify({
        aiContext: {
          compose: {
            output: outFile,
            manifest: manFile,
            resolveRegistryRules: false,
            resolveRfcManifest: false,
          }
        }
      }), 'utf8');

      assert.equal(sanitizeWorkstationPaths(`x ${sampleUserPath}/a`), 'x ~/repo/a');
      const r1 = await composeContext({ rootDir: dir });
      assert.equal(r1.ok, true, r1.message);
      assert.equal(r1.exitCode, 0);
      assert.equal(r1.written, true);
      const md1 = fs.readFileSync(outFile, 'utf8');
      const man1 = fs.readFileSync(manFile, 'utf8');
      assert.equal(md1.includes(sampleUserPath), false);
      assert.equal(md1.includes('~/repo'), true);

      const r2 = await composeContext({ rootDir: dir });
      assert.equal(r2.ok, true);
      assert.equal(fs.readFileSync(outFile, 'utf8'), md1);
      assert.equal(fs.readFileSync(manFile, 'utf8'), man1);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
      fs.rmSync(outDir, { recursive: true, force: true });
    }
  });
});
