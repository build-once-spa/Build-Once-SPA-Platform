import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { classifyAstViolation } from '#rfc/rfcRuleMatcher.ts';
import { checkPortKernel } from '../portKernelCheck.ts';

const withTempRepo = (files: Record<string, string>, fn: (dir: string) => void): void => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'port-kernel-'));
  try {
    for (const [rel, content] of Object.entries(files)) {
      const full = path.join(dir, rel);
      fs.mkdirSync(path.dirname(full), { recursive: true });
      fs.writeFileSync(full, content, 'utf8');
    }
    fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
};

describe('portKernelCheck (RFC-001-MAXIMAL-UNIVERSAL-PORT-KERNEL)', () => {
  it('flags adapter NotImplemented stubs and UI provider-identity branching in enforce mode', () => {
    withTempRepo(
      {
        'packages/backend-ott/src/playback.ts': `export const schedule = () => { throw new Error('Not supported by this OTT backend'); };`,
        'packages/ui-player/src/controller.ts': `export const pick = (flavor: string) => flavor === 'jellyfin' ? 1 : 2;`,
      },
      (dir) => {
        const res = checkPortKernel(ts, dir, { mode: 'enforce' });
        assert.equal(res.filesChecked, 2);
        assert.equal(res.violations.length, 2);
        assert.ok(res.violations.every((v) => classifyAstViolation(v) === 'maximal-universal-port-kernel'));
      },
    );
  });

  it('passes when UI dispatches on L0 switchMode and adapters honor rfc-allow or implement cleanly', () => {
    withTempRepo(
      {
        'packages/backend-ott/src/playback.ts': `export const resolveSession = async () => ({ url: 'https://cdn.invalid/a.m3u8' });`,
        'packages/ui-player/src/controller.ts': `export const pick = (mode: string) => mode === 'server-renegotiate' ? 1 : 2;`,
        'packages/backend-mock/src/stub.ts': `// rfc-allow RFC-001-MAXIMAL-UNIVERSAL-PORT-KERNEL: optional DVR disabled\nexport const dvr = () => { throw new Error('Not implemented'); };`,
      },
      (dir) => {
        const res = checkPortKernel(ts, dir, { mode: 'enforce' });
        assert.equal(res.violations.length, 0);
        assert.equal(res.warnings.length, 0);
      },
    );
  });

  it('routes hits to warnings in warn mode and skips scanning in off mode', () => {
    withTempRepo(
      {
        'packages/app-kit/src/boot.ts': `export const fn = (providerId: string) => { switch (providerId) { case 'plex': return 1; default: return 0; } };`,
      },
      (dir) => {
        const warnRes = checkPortKernel(ts, dir, { mode: 'warn' });
        assert.equal(warnRes.warnings.length, 1);
        assert.equal(warnRes.violations.length, 0);

        const offRes = checkPortKernel(ts, dir, { mode: 'off' });
        assert.equal(offRes.filesChecked, 0);
      },
    );
  });
});
