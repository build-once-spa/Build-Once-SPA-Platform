import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { createAgenticServices, type AgenticCliEvent } from '#agentic/index';
import { handleContextCompileBase } from '../contextCompileBaseAction.ts';

const makeEvent = (cwd: string, flags: Record<string, string | boolean>): AgenticCliEvent => ({
  command: 'context',
  args: ['compile-base'],
  flags,
  cwd,
  services: createAgenticServices(),
});

describe('handleContextCompileBase', () => {
  it('returns usage error when --manifest is missing', async () => {
    const res = await handleContextCompileBase(makeEvent(process.cwd(), {}), process.cwd(), false, (v) => v);
    assert.equal(res.ok, false);
    assert.equal(res.exitCode, 2);
  });

  it('compiles manifest file into --out directory', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cli-compile-base-'));
    try {
      const manifestPath = path.join(dir, 'rfc-manifest.json');
      const outDir = path.join(dir, 'out');
      fs.writeFileSync(
        manifestPath,
        JSON.stringify({
          version: 'v2.54',
          rules: [{
            id: 'RFC-001-TS-NO-ANY',
            rfc: 'RFC-001',
            title: 'No any',
            tier: 'MUST',
          }],
        }),
      );

      const res = await handleContextCompileBase(
        makeEvent(dir, { manifest: manifestPath, out: outDir }),
        dir,
        false,
        (v) => v,
      );
      assert.equal(res.ok, true);
      assert.equal(fs.existsSync(path.join(outDir, 'manifest.json')), true);
      assert.match(res.rawText ?? '', /compiled 1 rules \(v2\.54\)/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
