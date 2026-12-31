import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import ts from 'typescript';
import {
  checkWorkspaceSubpathExports,
  isWorkspaceExportsViolationKind,
  WORKSPACE_EXPORTS_VIOLATION_KIND,
} from '../workspaceSubpathExportsCheck.ts';

describe('checkWorkspaceSubpathExports', () => {
  it('validates violation kind enum guard', () => {
    assert.equal(isWorkspaceExportsViolationKind(WORKSPACE_EXPORTS_VIOLATION_KIND.MISSING_SUBPATH_EXPORT), true);
    assert.equal(isWorkspaceExportsViolationKind('unknown-kind'), false);
  });

  it('flags missing subpath exports and stale internal dependency ranges', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ws-subpath-fail-'));
    try {
      fs.mkdirSync(path.join(tmp, 'packages/contracts/src'), { recursive: true });
      fs.mkdirSync(path.join(tmp, 'packages/governance/src'), { recursive: true });
      fs.writeFileSync(
        path.join(tmp, 'packages/contracts/package.json'),
        JSON.stringify({
          name: '@scope/contracts',
          version: '0.3.0',
          exports: { '.': { import: './dist/index.js' } },
        }),
      );
      fs.writeFileSync(
        path.join(tmp, 'packages/governance/package.json'),
        JSON.stringify({
          name: '@scope/governance',
          version: '0.42.0',
          dependencies: { '@scope/contracts': '^0.2.1' },
        }),
      );
      fs.writeFileSync(
        path.join(tmp, 'packages/governance/src/rule.ts'),
        "import { MODE } from '@scope/contracts/governance';\nexport const m = MODE;\n",
      );

      const report = checkWorkspaceSubpathExports(ts, tmp);
      assert.equal(report.violations.length, 2);
      assert.ok(report.violations.some((v) => v.includes('missing "./governance"')));
      assert.ok(report.violations.some((v) => v.includes('does not satisfy workspace version "0.3.0"')));
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('flags expanded exports without bumped range relative to baseline and passes when bumped', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ws-subpath-base-'));
    try {
      fs.mkdirSync(path.join(tmp, 'packages/contracts/src/governance'), { recursive: true });
      fs.mkdirSync(path.join(tmp, 'packages/governance/src'), { recursive: true });
      fs.writeFileSync(
        path.join(tmp, 'packages/contracts/package.json'),
        JSON.stringify({
          name: '@scope/contracts',
          version: '0.2.1',
          exports: {
            '.': { import: './dist/index.js' },
            './governance': { import: './dist/governance/index.js' },
          },
        }),
      );
      fs.writeFileSync(
        path.join(tmp, 'packages/governance/package.json'),
        JSON.stringify({
          name: '@scope/governance',
          version: '0.42.0',
          dependencies: { '@scope/contracts': '^0.2.1' },
        }),
      );
      fs.writeFileSync(
        path.join(tmp, 'packages/governance/src/rule.ts'),
        "import { MODE } from '@scope/contracts/governance';\nexport const m = MODE;\n",
      );

      const baseline = new Map([
        ['@scope/contracts', { version: '0.2.1', exportsKeys: ['.'] }],
        ['@scope/governance', { version: '0.42.0', dependencies: { '@scope/contracts': '^0.2.1' } }],
      ]);

      const unbumpedReport = checkWorkspaceSubpathExports(ts, tmp, { baselineByPkgName: baseline });
      assert.equal(unbumpedReport.violations.length, 1);
      assert.ok(unbumpedReport.violations[0]?.includes('added subpath exports (./governance)'));

      fs.writeFileSync(
        path.join(tmp, 'packages/contracts/package.json'),
        JSON.stringify({
          name: '@scope/contracts',
          version: '0.3.0',
          exports: {
            '.': { import: './dist/index.js' },
            './governance': { import: './dist/governance/index.js' },
          },
        }),
      );
      fs.writeFileSync(
        path.join(tmp, 'packages/governance/package.json'),
        JSON.stringify({
          name: '@scope/governance',
          version: '0.42.0',
          dependencies: { '@scope/contracts': '^0.3.0' },
        }),
      );

      const bumpedReport = checkWorkspaceSubpathExports(ts, tmp, { baselineByPkgName: baseline });
      assert.deepEqual(bumpedReport.violations, []);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
