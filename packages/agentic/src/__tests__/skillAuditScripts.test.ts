import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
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

test('bundled Python audit scripts exist, compile cleanly, and contain no private paths', () => {
  for (const { label, full } of AUDIT_SCRIPTS) {
    assert.equal(fs.existsSync(full), true, `Missing audit script ${label}`);

    const source = fs.readFileSync(full, 'utf8');
    assert.doesNotMatch(
      source,
      /\/Users\/|\/home\/|Brads Playground|bradley|awodu|shared-browser|best-media|build-once-spa-platform/i,
    );

    try {
      execFileSync('python3', ['-B', '-m', 'py_compile', full], {
        encoding: 'utf8',
        env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' },
      });
    } finally {
      fs.rmSync(path.join(path.dirname(full), '__pycache__'), { recursive: true, force: true });
    }
  }
});
