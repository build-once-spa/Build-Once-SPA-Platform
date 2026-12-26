import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const SKILLS_DIR = fileURLToPath(new URL('../../skills', import.meta.url));
const AUDIT_SCRIPTS = [
  'rfc-001-audit/scripts/audit_rfc.py',
  'oss-docs-and-demos/scripts/audit_doc_hero.py',
  'study-guide-rigor/scripts/audit_guide.py',
];

test('bundled Python audit scripts exist, compile cleanly, and contain no private paths', () => {
  for (const rel of AUDIT_SCRIPTS) {
    const full = path.join(SKILLS_DIR, rel);
    assert.equal(fs.existsSync(full), true, `Missing bundled script ${rel}`);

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
