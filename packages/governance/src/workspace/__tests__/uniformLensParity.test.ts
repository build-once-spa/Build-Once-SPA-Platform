import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { checkUniformLensParity } from '../uniformLensParity.ts';

const withTempWorkspace = (files: Record<string, string>, fn: (dir: string) => void): void => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-uniform-lens-'));
  try {
    for (const [rel, content] of Object.entries(files)) {
      const abs = path.join(dir, rel);
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      fs.writeFileSync(abs, content, 'utf8');
    }
    fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
};

describe('checkUniformLensParity', () => {
  it('passes when all workspace targets pin uniform governance and RFC manifest versions', () => {
    withTempWorkspace(
      {
        'repo-a/package.json': JSON.stringify({
          name: '@oc/repo-a',
          devDependencies: { '@build-once-spa/governance': '^0.54.1' },
        }),
        'repo-a/AGENTS.md': '<!-- rfc-pin: manifest=v2.88 -->\n',
        'repo-a/GEMINI.md': '<!-- rfc-pin: manifest=v2.88 -->\n',
        'repo-b/package.json': JSON.stringify({
          name: '@oc/repo-b',
          dependencies: { '@build-once-spa/governance': '0.54.1' },
        }),
        'repo-b/AGENTS.md': '<!-- rfc-pin: manifest=v2.88 -->\n',
      },
      (dir) => {
        const report = checkUniformLensParity({
          targets: [
            { rootDir: path.join(dir, 'repo-a') },
            { rootDir: path.join(dir, 'repo-b') },
          ],
        });
        assert.equal(report.ok, true);
        assert.equal(report.expectedGovernanceVersion, '0.54.1');
        assert.equal(report.expectedRfcManifestPin, 'v2.88');
        assert.equal(report.findings.length, 0);
      },
    );
  });

  it('flags governance version mismatch, RFC pin mismatch, and intra-target pin drift', () => {
    withTempWorkspace(
      {
        'repo-a/package.json': JSON.stringify({
          name: '@oc/repo-a',
          devDependencies: { '@build-once-spa/governance': '^0.54.1' },
        }),
        'repo-a/AGENTS.md': '<!-- rfc-pin: manifest=v2.88 -->\n',
        'repo-b/package.json': JSON.stringify({
          name: '@oc/repo-b',
          devDependencies: { '@build-once-spa/governance': '^0.52.0' },
        }),
        'repo-b/AGENTS.md': '<!-- rfc-pin: manifest=v2.87 -->\n',
        'repo-b/GEMINI.md': '<!-- rfc-pin: manifest=v2.86 -->\n',
      },
      (dir) => {
        const report = checkUniformLensParity({
          targets: [
            { rootDir: path.join(dir, 'repo-a') },
            { rootDir: path.join(dir, 'repo-b') },
          ],
          expectedGovernanceVersion: '0.54.1',
          expectedRfcManifestPin: 'v2.88',
        });
        assert.equal(report.ok, false);
        const codes = report.findings.map((f) => f.code);
        assert.ok(codes.includes('GOVERNANCE_VERSION_MISMATCH'));
        assert.ok(codes.includes('INTRA_TARGET_RFC_PIN_DRIFT'));
        assert.ok(codes.includes('RFC_PIN_MISMATCH'));
      },
    );
  });
});
