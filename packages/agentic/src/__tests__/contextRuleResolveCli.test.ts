import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { dispatchAgenticCli } from '../index.ts';

function writeFixture(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agentic-rule-'));
  fs.mkdirSync(path.join(dir, '.ai', 'modules'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'rules'), { recursive: true });
  fs.writeFileSync(path.join(dir, '.ai', 'core.md'), '# Core\n');
  fs.writeFileSync(
    path.join(dir, '.ai', 'modules', 'communication-core.md'),
    '---\ndescription: Comm\n---\n<!-- rule:CORE-TEST-01 -->\n- Core rule text.\n',
  );
  fs.writeFileSync(
    path.join(dir, 'rules', 'registry.json'),
    JSON.stringify({
      schemaVersion: '1.0',
      rules: [
        { id: 'CORE-TEST-01', scope: 'global', tier: 'MUST', title: 'Core test rule', cues: ['ALWAYS'], module: 'communication-core', anchor: 'CORE-TEST-01' },
      ],
    }),
  );
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({ schemaVersion: '1.0', version: 'v1.0', rules: [] }));
  fs.writeFileSync(
    path.join(dir, 'build-once-spa.config.json'),
    JSON.stringify({ aiContext: { rfc: { manifestPath: 'manifest.json' }, rules: { registryPath: 'rules/registry.json' } } }),
  );
  return dir;
}

describe('build-once-agentic context rule resolve', () => {
  it('should resolve registry symbols through the agentic context wrapper', async () => {
    const dir = writeFixture();
    try {
      const ok = await dispatchAgenticCli(['context', 'rule', 'resolve', 'CORE-TEST-01'], { cwd: dir });
      assert.equal(ok.ok, true);
      assert.equal(ok.exitCode, undefined);
      assert.match(ok.rawText ?? '', /Resolved CORE-TEST-01/);
      assert.match(ok.rawText ?? '', /Core rule text\./);

      const json = await dispatchAgenticCli(['context', 'rule', 'resolve', 'CORE-TEST-01', '--json'], { cwd: dir });
      assert.equal(json.rawText, undefined);
      const data = json.body.data as { canonicalId: string; source: string } | undefined;
      assert.equal(data?.canonicalId, 'CORE-TEST-01');
      assert.equal(data?.source, 'registry');

      const unknown = await dispatchAgenticCli(['context', 'rule', 'resolve', 'CORE-NOPE'], { cwd: dir });
      assert.equal(unknown.ok, false);
      assert.equal(unknown.exitCode, 1);

      const usage = await dispatchAgenticCli(['context', 'rule', 'resolve'], { cwd: dir });
      assert.equal(usage.ok, false);
      assert.equal(usage.exitCode, 2);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
