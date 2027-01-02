import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const SKILLS_DIR = fileURLToPath(new URL('../../skills', import.meta.url));
const SKILL_SCRIPTS: ReadonlyArray<string> = [
  'markdown-to-pdf-docs/scripts/audit_external_links.py',
  'markdown-to-pdf-docs/scripts/md_to_pdf.py',
  'oss-docs-and-demos/scripts/audit_doc_hero.py',
];

describe('@build-once-spa/docs-tooling skill Python scripts', () => {
  it('exist, compile cleanly with python3 -B -m py_compile, and contain no workstation paths', () => {
    for (const rel of SKILL_SCRIPTS) {
      const full = path.join(SKILLS_DIR, rel);
      assert.equal(fs.existsSync(full), true, `Missing skill script ${rel}`);
      const source = fs.readFileSync(full, 'utf8');
      assert.doesNotMatch(source, /\/Users\/|\/home\/|Brads Playground|bradley|awodu|shared-browser|best-media|build-once-spa-platform/i);
      const pycacheDir = fs.mkdtempSync(path.join(os.tmpdir(), 'docs-tooling-pycompile-'));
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
});
