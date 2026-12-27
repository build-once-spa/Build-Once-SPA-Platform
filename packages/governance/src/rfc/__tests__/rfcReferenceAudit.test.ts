import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { FALLBACK_RFC_MANIFEST } from '../rfcFallbackManifest.ts';
import { auditRfcRuleReferences, formatRfcRuleMigrationMarkdown } from '../rfcReferenceAudit.ts';

describe('rfcReferenceAudit', () => {
  it('flags retired rule IDs in active files while ignoring archive/skip dirs and renders markdown', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-ref-audit-'));
    try {
      fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
      fs.mkdirSync(path.join(dir, 'archive'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'src/doc.md'), 'Legacy RFC-OLD-ID reference.\n');
      fs.writeFileSync(path.join(dir, 'archive/old.md'), 'Legacy RFC-OLD-ID reference.\n');

      const manifest = {
        ...FALLBACK_RFC_MANIFEST,
        ruleAliases: [{
          id: 'RFC-OLD-ID',
          canonicalId: 'RFC-001-TS-NO-ANY',
          since: 'v2.40',
          retiredIn: 'v2.40',
          reason: 'Renamed',
          owner: 'maintainers',
        }],
      };

      const audit = auditRfcRuleReferences(dir, manifest);
      assert.equal(audit.ok, false);
      assert.equal(audit.findings.length, 1);
      assert.equal(audit.findings[0]?.file, 'src/doc.md');

      const md = formatRfcRuleMigrationMarkdown('v2.48', manifest.ruleAliases);
      assert.match(md, /\| `RFC-OLD-ID` \| `RFC-001-TS-NO-ANY` \|/);
      assert.match(formatRfcRuleMigrationMarkdown('v2.48', []), /No retired rule IDs/);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
