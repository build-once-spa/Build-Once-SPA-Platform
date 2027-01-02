import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  DEFAULT_WORKSPACE_L0_MAX_BYTES,
  DEFAULT_WORKSPACE_MODULE_MAX_BYTES,
  checkWorkspaceDeterminism,
  generateWorkspaceContext,
  validateWorkspaceConfig,
  type AiContextWorkspaceConfig,
} from '../workspace/index.ts';

const SAMPLE_CONFIG: AiContextWorkspaceConfig = {
  name: 'Acme Multi-Repo',
  description: 'Shared runtime, web client, and edge gateway workspace.',
  repos: [
    {
      id: 'core-lib',
      name: 'Core Library',
      path: 'packages/core-lib',
      role: 'Zero-dependency runtime contracts and helpers.',
      verifyCommand: 'npm run typecheck && npm test',
      docsPath: 'packages/core-lib/README.md',
      ownerTier: 'core',
    },
    {
      id: 'web-app',
      name: 'Web Consumer App',
      path: 'apps/web-app',
      role: 'Browser consumer composing core-lib.',
      dependsOn: ['core-lib'],
      verifyCommand: 'npm run build && npm test',
      docsPath: 'apps/web-app/README.md',
      ownerTier: 'consumer',
    },
  ],
  rules: [
    {
      id: 'WS-STRICT-TS-01',
      tier: 'MUST',
      summary: 'Enforce strict TypeScript with zero explicit any across all repos.',
      module: 'engineering-contracts',
      anchor: 'RFC-001-TS-NO-ANY',
    },
  ],
  toolchain: {
    nodeVersion: '>=22.18',
    packageManager: 'npm',
    verifyAllCommand: 'npm run typecheck && npm run lint && npm run build && npm test',
    gates: [
      {
        id: 'pre-pr-verify',
        name: 'Pre-PR Verification',
        stage: 'pre-pr',
        required: true,
        command: 'npm run verify:all',
      },
    ],
  },
  extraCoreBullets: ['Build core-lib before running consumer app tests.'],
  relativeLinks: [{ label: 'Workspace Architecture', target: 'docs/architecture.md' }],
};

describe('Declarative workspace context schema & generator (#301)', () => {
  it('should generate core.md, repo-map-full.md, and toolchain-verification.md within 8,192 B L0 budget', () => {
    const result = generateWorkspaceContext(SAMPLE_CONFIG);
    assert.equal(result.ok, true);
    assert.equal(result.findings.length, 0);
    assert.equal(result.metrics.maxL0Bytes, DEFAULT_WORKSPACE_L0_MAX_BYTES);
    assert.equal(result.metrics.maxModuleBytes, DEFAULT_WORKSPACE_MODULE_MAX_BYTES);
    assert.ok(result.metrics.coreBytes > 0 && result.metrics.coreBytes <= DEFAULT_WORKSPACE_L0_MAX_BYTES);

    assert.match(result.files.coreMd, /# Acme Multi-Repo Workspace/);
    assert.match(result.files.coreMd, /\[Core Library\]\(\.\.\/packages\/core-lib\)/);
    assert.match(result.files.coreMd, /\[repo-map-full\.md\]\(\.\/modules\/repo-map-full\.md\)/);
    assert.match(result.files.coreMd, /\[toolchain-verification\.md\]\(\.\/modules\/toolchain-verification\.md\)/);
    assert.match(result.files.coreMd, /WS-STRICT-TS-01/);

    assert.match(result.files.repoMapFullMd, /<!-- rule:WS-REPO-MAP -->/);
    assert.match(result.files.repoMapFullMd, /\.\.\/\.\.\/packages\/core-lib/);
    assert.match(result.files.toolchainVerificationMd, /<!-- rule:WS-TOOLCHAIN-GATES -->/);
    assert.match(result.files.toolchainVerificationMd, /pre-pr-verify/);
  });

  it('should verify determinism across repeated invocations', () => {
    const check = checkWorkspaceDeterminism(SAMPLE_CONFIG);
    assert.equal(check.ok, true);
    assert.equal(check.deterministic, true);
    assert.equal(check.findings.length, 0);
  });

  it('should write generated files and pass on-disk relative link verification when targets exist', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agentic-ws-gen-'));
    try {
      fs.mkdirSync(path.join(tmpDir, 'packages', 'core-lib'), { recursive: true });
      fs.mkdirSync(path.join(tmpDir, 'apps', 'web-app'), { recursive: true });
      fs.mkdirSync(path.join(tmpDir, 'docs'), { recursive: true });
      fs.writeFileSync(path.join(tmpDir, 'packages', 'core-lib', 'README.md'), '# Core\n');
      fs.writeFileSync(path.join(tmpDir, 'apps', 'web-app', 'README.md'), '# Web\n');
      fs.writeFileSync(path.join(tmpDir, 'docs', 'architecture.md'), '# Arch\n');

      const result = generateWorkspaceContext(SAMPLE_CONFIG, {
        rootDir: tmpDir,
        verifyRelativeLinksOnDisk: true,
        write: true,
      });
      assert.equal(result.ok, true);
      assert.equal(fs.existsSync(path.join(tmpDir, '.ai', 'core.md')), true);
      assert.equal(fs.existsSync(path.join(tmpDir, '.ai', 'modules', 'repo-map-full.md')), true);
      assert.equal(fs.existsSync(path.join(tmpDir, '.ai', 'modules', 'toolchain-verification.md')), true);

      fs.rmSync(path.join(tmpDir, 'docs', 'architecture.md'));
      const broken = generateWorkspaceContext(SAMPLE_CONFIG, {
        rootDir: tmpDir,
        verifyRelativeLinksOnDisk: true,
        write: false,
      });
      assert.equal(broken.ok, false);
      assert.equal(broken.findings.some((f) => f.code === 'broken-relative-link'), true);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  it('should fail closed on duplicate repo IDs, unknown dependencies, workstation paths, secrets, and budget overflow', () => {
    const duplicate = validateWorkspaceConfig({
      name: 'Bad',
      repos: [
        {
          id: 'r1',
          name: 'One',
          path: 'a',
          role: 'r1',
        },
        {
          id: 'r1',
          name: 'Two',
          path: 'b',
          role: 'r2',
          dependsOn: ['missing'],
        },
      ],
    });
    assert.equal(duplicate.ok, false);
    assert.equal(duplicate.findings.some((f) => f.code === 'duplicate-repo-id'), true);
    assert.equal(duplicate.findings.some((f) => f.code === 'unknown-dependency'), true);

    const badPath = ['/Users', 'privateuser', 'repos', 'core'].join('/');
    const unsafe = generateWorkspaceContext({
      ...SAMPLE_CONFIG,
      repos: [{
        id: 'r1',
        name: 'One',
        path: badPath,
        role: 'Core',
      }],
      extraCoreBullets: [`Token ${['ghp', 'Z'.repeat(24)].join('_')}`],
    });
    assert.equal(unsafe.ok, false);
    assert.equal(unsafe.findings.some((f) => f.code === 'workstation-path'), true);
    assert.equal(unsafe.findings.some((f) => f.code === 'unsafe-secret'), true);

    const overBudget = generateWorkspaceContext({
      ...SAMPLE_CONFIG,
      maxL0Bytes: 128,
    });
    assert.equal(overBudget.ok, false);
    assert.equal(overBudget.findings.some((f) => f.code === 'budget-exceeded' && f.file === 'core.md'), true);
  });
});
