import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  CHANGESET_CHECK_CODE,
  checkChangesetPresence,
  isChangesetCheckCode,
} from '../changesetPresenceCheck.ts';
import { evaluateChangeset } from '../prGate.ts';

const withTempRepo = (hasChangesetConfig: boolean, fn: (dir: string) => void): void => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'changeset-presence-'));
  try {
    if (hasChangesetConfig) {
      fs.mkdirSync(path.join(dir, '.changeset'), { recursive: true });
      fs.writeFileSync(path.join(dir, '.changeset', 'config.json'), '{}');
    }
    fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
};

describe('CHANGESET_CHECK_CODE', () => {
  it('exposes frozen enum and runtime guard', () => {
    assert.equal(Object.isFrozen(CHANGESET_CHECK_CODE), true);
    assert.equal(CHANGESET_CHECK_CODE.MISSING_CHANGESET_FILE, 'MISSING_CHANGESET_FILE');
    assert.equal(CHANGESET_CHECK_CODE.UNCOVERED_PUBLISHABLE_PACKAGE, 'UNCOVERED_PUBLISHABLE_PACKAGE');
    assert.equal(isChangesetCheckCode('MISSING_CHANGESET_FILE'), true);
    assert.equal(isChangesetCheckCode('UNCOVERED_PUBLISHABLE_PACKAGE'), true);
    assert.equal(isChangesetCheckCode('OTHER_CODE'), false);
    assert.equal(isChangesetCheckCode(null), false);
  });
});

describe('checkChangesetPresence', () => {
  it('is a no-op when .changeset/config.json does not exist', () => {
    withTempRepo(false, (dir) => {
      const findings = checkChangesetPresence({
        rootDir: dir,
        changedFiles: [{ path: 'packages/governance/src/pr/prGate.ts' }],
      });
      assert.deepEqual(findings, []);
    });
  });

  it('fails when runtime package source changes without a .changeset/*.md entry', () => {
    withTempRepo(true, (dir) => {
      const findings = checkChangesetPresence({
        rootDir: dir,
        changedFiles: [
          { path: 'packages/governance/src/pr/prGate.ts' },
          { path: '.changeset/README.md' },
        ],
      });
      assert.equal(findings.length, 1);
      assert.equal(findings[0]?.code, CHANGESET_CHECK_CODE.MISSING_CHANGESET_FILE);
      assert.equal(findings[0]?.severity, 'error');
      assert.match(findings[0]?.message ?? '', /\.changeset\/<slug>\.md/);
    });
  });

  it('passes when a .changeset/<slug>.md file is included alongside runtime source changes', () => {
    withTempRepo(true, (dir) => {
      const findings = checkChangesetPresence({
        rootDir: dir,
        changedFiles: [
          { path: 'packages/governance/src/pr/prGate.ts' },
          { path: '.changeset/add-gate.md' },
        ],
      });
      assert.deepEqual(findings, []);
    });
  });

  it('ignores test, spec, markdown, and pdf files under packages/*/src/**', () => {
    withTempRepo(true, (dir) => {
      const findings = checkChangesetPresence({
        rootDir: dir,
        changedFiles: [
          { path: 'packages/governance/src/pr/__tests__/prGate.test.ts' },
          { path: 'packages/governance/src/pr/foo.spec.ts' },
          { path: 'packages/governance/src/README.md' },
          { path: 'packages/governance/src/docs.pdf' },
        ],
      });
      assert.deepEqual(findings, []);
    });
  });

  it('skips changeset-release/* branches and chore:no-ticket / chore:no-changeset labels', () => {
    withTempRepo(true, (dir) => {
      assert.deepEqual(
        checkChangesetPresence({
          rootDir: dir,
          headBranch: 'changeset-release/main',
          changedFiles: [{ path: 'packages/governance/src/pr/prGate.ts' }],
        }),
        [],
      );
      assert.deepEqual(
        checkChangesetPresence({
          rootDir: dir,
          labels: ['chore:no-ticket'],
          changedFiles: [{ path: 'packages/governance/src/pr/prGate.ts' }],
        }),
        [],
      );
      assert.deepEqual(
        checkChangesetPresence({
          rootDir: dir,
          labels: ['chore:no-changeset'],
          changedFiles: [{ path: 'packages/governance/src/pr/prGate.ts' }],
        }),
        [],
      );
    });
  });

  it('wires into evaluateChangeset when rootDir has .changeset/config.json', () => {
    withTempRepo(true, (dir) => {
      const body = [
        'Closes #685',
        '## Overview\nTest.',
        '## Description\nDetails.',
        '## Testing Instructions\nRan tests.',
        '## Operational Readiness Checklist',
        '- [ ] **Compatibility & Rollback:** Additive.',
        '- [ ] **Monitoring & Verification:** Verified.',
        '- [ ] **Safety & Privacy:** Clean.',
      ].join('\n\n');

      const failReport = evaluateChangeset({
        rootDir: dir,
        title: 'feat(governance): test changeset check',
        body,
        changedFiles: [{
          path: 'packages/governance/src/pr/prGate.ts',
          additions: 5,
          deletions: 1,
        }],
      });
      assert.equal(failReport.ok, false);
      assert.ok(failReport.findings.some((f) => f.code === CHANGESET_CHECK_CODE.MISSING_CHANGESET_FILE));

      const passReport = evaluateChangeset({
        rootDir: dir,
        title: 'feat(governance): test changeset check',
        body,
        changedFiles: [
          { path: 'packages/governance/src/pr/prGate.ts', additions: 5, deletions: 1 },
          { path: '.changeset/add-gate.md', additions: 5, deletions: 0 },
        ],
      });
      assert.equal(passReport.ok, true);
    });
  });

  it('replays #457-style multi-package change where only one publishable package is in .changeset/*.md', () => {
    withTempRepo(true, (dir) => {
      fs.mkdirSync(path.join(dir, 'packages', 'app-kit'), { recursive: true });
      fs.mkdirSync(path.join(dir, 'packages', 'core'), { recursive: true });
      fs.writeFileSync(
        path.join(dir, 'packages', 'app-kit', 'package.json'),
        JSON.stringify({ name: '@openwebclient/app-kit', version: '0.1.0' }),
      );
      fs.writeFileSync(
        path.join(dir, 'packages', 'core', 'package.json'),
        JSON.stringify({ name: '@openwebclient/core', version: '0.1.0' }),
      );
      fs.writeFileSync(
        path.join(dir, '.changeset', 'core-only.md'),
        "---\n'@openwebclient/core': patch\n---\n\nCore update.\n",
      );

      const failFindings = checkChangesetPresence({
        rootDir: dir,
        changedFiles: [
          { path: 'packages/app-kit/src/boot.ts' },
          { path: 'packages/core/src/index.ts' },
          { path: '.changeset/core-only.md' },
        ],
      });
      assert.equal(failFindings.length, 1);
      assert.equal(failFindings[0]?.code, CHANGESET_CHECK_CODE.UNCOVERED_PUBLISHABLE_PACKAGE);
      assert.equal(failFindings[0]?.severity, 'error');
      assert.match(failFindings[0]?.message ?? '', /@openwebclient\/app-kit/);
      assert.doesNotMatch(failFindings[0]?.message ?? '', /@openwebclient\/core/);

      fs.writeFileSync(
        path.join(dir, '.changeset', 'core-only.md'),
        "---\n'@openwebclient/core': patch\n\"@openwebclient/app-kit\": minor\n---\n\nBoth packages.\n",
      );
      const passFindings = checkChangesetPresence({
        rootDir: dir,
        changedFiles: [
          { path: 'packages/app-kit/src/boot.ts' },
          { path: 'packages/core/src/index.ts' },
          { path: '.changeset/core-only.md' },
        ],
      });
      assert.deepEqual(passFindings, []);
    });
  });

  it('reads .changeset/*.md frontmatter from unified diff patch when file is not on disk', () => {
    withTempRepo(true, (dir) => {
      fs.mkdirSync(path.join(dir, 'packages', 'app-kit'), { recursive: true });
      fs.writeFileSync(
        path.join(dir, 'packages', 'app-kit', 'package.json'),
        JSON.stringify({ name: '@openwebclient/app-kit', version: '0.1.0' }),
      );

      const patch = [
        '--- /dev/null',
        '+++ b/.changeset/from-patch.md',
        '@@ -0,0 +1,5 @@',
        '+---',
        '+"@openwebclient/app-kit": patch',
        '+---',
        '+',
        '+Patch-based changeset.',
      ].join('\n');

      const findings = checkChangesetPresence({
        rootDir: dir,
        changedFiles: [
          { path: 'packages/app-kit/src/boot.ts' },
          { path: '.changeset/from-patch.md', patch },
        ],
      });
      assert.deepEqual(findings, []);
    });
  });

  it('skips packages with private: true in package.json', () => {
    withTempRepo(true, (dir) => {
      fs.mkdirSync(path.join(dir, 'packages', 'internal-app'), { recursive: true });
      fs.writeFileSync(
        path.join(dir, 'packages', 'internal-app', 'package.json'),
        JSON.stringify({ name: '@internal/app', private: true }),
      );

      const privateOnly = checkChangesetPresence({
        rootDir: dir,
        changedFiles: [{ path: 'packages/internal-app/src/main.ts' }],
      });
      assert.deepEqual(privateOnly, []);

      fs.mkdirSync(path.join(dir, 'packages', 'pub-pkg'), { recursive: true });
      fs.writeFileSync(
        path.join(dir, 'packages', 'pub-pkg', 'package.json'),
        JSON.stringify({ name: '@openwebclient/pub-pkg', version: '0.1.0' }),
      );
      fs.writeFileSync(
        path.join(dir, '.changeset', 'pub.md'),
        "---\n'@openwebclient/pub-pkg': patch\n---\n\nPublishable only.\n",
      );

      const mixed = checkChangesetPresence({
        rootDir: dir,
        changedFiles: [
          { path: 'packages/internal-app/src/main.ts' },
          { path: 'packages/pub-pkg/src/index.ts' },
          { path: '.changeset/pub.md' },
        ],
      });
      assert.deepEqual(mixed, []);
    });
  });

  it('honors No release: <reason> PR-body opt-out and rejects bare No release:', () => {
    withTempRepo(true, (dir) => {
      const baseBody = [
        'Closes #751',
        '## Overview\nTest.',
        '## Description\nDetails.',
        '## Testing Instructions\nRan tests.',
        '## Operational Readiness Checklist',
        '- [ ] **Compatibility & Rollback:** Additive.',
        '- [ ] **Monitoring & Verification:** Verified.',
        '- [ ] **Safety & Privacy:** Clean.',
      ].join('\n\n');

      const bareFail = evaluateChangeset({
        rootDir: dir,
        title: 'chore(governance): internal refactor',
        body: `${baseBody}\n\nNo release:`,
        changedFiles: [{
          path: 'packages/governance/src/pr/prGate.ts',
          additions: 5,
          deletions: 1,
        }],
      });
      assert.equal(bareFail.ok, false);
      assert.ok(bareFail.findings.some((f) => f.code === CHANGESET_CHECK_CODE.MISSING_CHANGESET_FILE));

      const optOutPass = evaluateChangeset({
        rootDir: dir,
        title: 'chore(governance): internal refactor',
        body: `${baseBody}\n\nNo release: internal test-harness refactor with no published API change`,
        changedFiles: [{
          path: 'packages/governance/src/pr/prGate.ts',
          additions: 5,
          deletions: 1,
        }],
      });
      assert.equal(optOutPass.ok, true);
    });
  });
});
