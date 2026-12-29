import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { createAgenticServices } from '#agentic/index';
import { handleContextAuditMechanical } from '../contextAuditMechanicalAction.ts';

describe('handleContextAuditMechanical', () => {
  it('passes when manifest AST rules are covered and SKILL.md/modules are within budget', async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'agentic-audit-mech-'));
    try {
      const manifestPath = path.join(tmp, 'rfc-manifest.json');
      fs.mkdirSync(path.join(tmp, 'modules'), { recursive: true });
      fs.writeFileSync(path.join(tmp, 'modules', 'core.md'), '# Core\n\nCompact.\n');
      fs.writeFileSync(
        manifestPath,
        JSON.stringify({
          schemaVersion: '1.0',
          version: 'v2.61',
          name: 'engineering-rfcs',
          defaultThresholds: { failUnder: 85, warnUnder: 95, failOnMust: true },
          rules: [
            {
              id: 'RFC-001-NO-ANY',
              rfc: 'RFC-001',
              section: '5.1',
              title: 'Disallow any',
              docUrl: 'https://example.invalid/1',
              tier: 'MUST',
              weight: 10,
              appliesTo: ['**/*.ts'],
              engine: 'ast',
              astRule: 'no-any',
              why: 'Strict types',
              fixSuggestion: 'Avoid any',
            },
          ],
        }),
      );

      const services = createAgenticServices();
      const loaded = await services.loadGovernanceConfig(tmp);
      const res = await handleContextAuditMechanical(
        {
          command: 'context',
          args: ['audit-mechanical'],
          rawArgs: ['audit-mechanical'],
          flags: { manifest: manifestPath },
          cwd: tmp,
          services,
        },
        tmp,
        loaded,
        (v) => v,
      );

      assert.equal(res.ok, true);
      assert.equal(res.statusCode, 200);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
