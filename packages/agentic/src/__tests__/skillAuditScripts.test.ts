import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const AGENTIC_SKILLS_DIR = fileURLToPath(new URL('../../skills', import.meta.url));
const DOCS_TOOLING_SKILLS_DIR = fileURLToPath(new URL('../../../docs-tooling/skills', import.meta.url));
const GOVERNANCE_SKILLS_DIR = fileURLToPath(new URL('../../../governance/skills', import.meta.url));
const AUDIT_SCRIPTS: ReadonlyArray<{ readonly label: string; readonly full: string }> = [
  {
    label: 'packages/governance/skills/rfc-001-audit/scripts/audit_rfc.py',
    full: path.join(GOVERNANCE_SKILLS_DIR, 'rfc-001-audit/scripts/audit_rfc.py'),
  },
  {
    label: 'packages/docs-tooling/skills/oss-docs-and-demos/scripts/audit_doc_hero.py',
    full: path.join(DOCS_TOOLING_SKILLS_DIR, 'oss-docs-and-demos/scripts/audit_doc_hero.py'),
  },
  {
    label: 'study-guide-rigor/scripts/audit_guide.py',
    full: path.join(AGENTIC_SKILLS_DIR, 'study-guide-rigor/scripts/audit_guide.py'),
  },
];

const BACKLOG_SCRIPTS = [
  'backlog-management/scripts/audit-backlog.ts',
  'backlog-management/scripts/reconcile-priority.ts',
  'backlog-management/scripts/detect-drift.ts',
] as const;

test('bundled Python audit scripts exist, compile cleanly, and contain no private paths', () => {
  for (const { label, full } of AUDIT_SCRIPTS) {
    assert.equal(fs.existsSync(full), true, `Missing audit script ${label}`);

    const source = fs.readFileSync(full, 'utf8');
    assert.doesNotMatch(
      source,
      /\/Users\/|\/home\/|Brads Playground|bradley|awodu|shared-browser|best-media|build-once-spa-platform/i,
    );

    const pycacheDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agentic-pycompile-'));
    try {
      execFileSync('python3', ['-B', '-m', 'py_compile', full], {
        encoding: 'utf8',
        env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1', PYTHONPYCACHEPREFIX: pycacheDir },
      });
    } finally {
      fs.rmSync(pycacheDir, { recursive: true, force: true });
    }
  }
});

test('bundled backlog-management TypeScript scripts exist, contain no private paths, and emit deterministic JSON', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'backlog-scripts-'));
  const fixturePath = path.join(tmpDir, 'snapshot.json');
  fs.writeFileSync(
    fixturePath,
    JSON.stringify([
      {
        repo: 'org/repo-a',
        number: 10,
        title: 'feat(agentic): add backlog audit skill',
        body: '## Summary\nAdd backlog audit skill for agentic.',
        state: 'OPEN',
        boardStatus: 'Backlog',
        projectIds: ['PVT_1'],
        roi: 8,
        effortPoints: 2,
        priorityScore: 4,
      },
    ]),
    'utf8',
  );

  try {
    for (const rel of BACKLOG_SCRIPTS) {
      const full = path.join(AGENTIC_SKILLS_DIR, rel);
      assert.equal(fs.existsSync(full), true, `Missing backlog script ${rel}`);
      const source = fs.readFileSync(full, 'utf8');
      assert.doesNotMatch(
        source,
        /\/Users\/|\/home\/|Brads Playground|bradley|awodu|shared-browser|best-media|build-once-spa-platform/i,
      );

      const res = spawnSync(process.execPath, [full, '--input', fixturePath], { encoding: 'utf8' });
      assert.equal(res.status, 0, `${rel} failed: ${res.stderr}`);
      const parsed = JSON.parse(res.stdout) as { readonly ok?: boolean; readonly schemaVersion?: string };
      assert.equal(parsed.ok, true);
      assert.equal(parsed.schemaVersion, '1.0');
    }
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
