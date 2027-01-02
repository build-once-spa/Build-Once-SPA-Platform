import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  buildToolArgv,
  GOV_MCP_TOOLS,
  isGovMcpTaskClass,
  listGovMcpToolsForTaskClass,
  measureGovMcpSchemaBudget,
} from '../govMcpTools.ts';

describe('govMcpTools', () => {
  it('validates task classes and scopes mutating tools to privileged classes', () => {
    assert.equal(isGovMcpTaskClass('code-and-unit-test'), true);
    assert.equal(isGovMcpTaskClass('unknown-class'), false);

    assert.equal(listGovMcpToolsForTaskClass('read-only-audit').some((t) => t.name === 'ticket_delivery'), false);
    assert.equal(listGovMcpToolsForTaskClass('cloud-iam-or-ci').some((t) => t.name === 'ticket_delivery'), true);
  });

  it('keeps total tool schema under 600 tokens and builds deterministic CLI argvs', () => {
    const budget = measureGovMcpSchemaBudget(GOV_MCP_TOOLS);
    assert.equal(budget.within600TokenFloor, true);

    assert.deepEqual(
      buildToolArgv('rfc_score', { rootDir: '.', baseRef: 'main', allFiles: true }),
      [
        'rfc-score',
        '--compact',
        '--root',
        '.',
        '--base',
        'main',
        '--all',
      ],
    );
    assert.deepEqual(
      buildToolArgv('check_changeset', {
        provider: 'github-pr',
        repo: 'a/b',
        pr: 9,
        title: 't',
        body: 'b',
      }),
      [
        'check-changeset',
        '--compact',
        '--provider',
        'github-pr',
        '--repo',
        'a/b',
        '--pr',
        '9',
        '--title',
        't',
        '--body',
        'b',
      ],
    );
    assert.deepEqual(
      buildToolArgv('ticket_delivery', {
        event: 'pr-merged',
        repo: 'a/b',
        issues: [1, 2],
        sha: 'abc',
        dryRun: true,
      }),
      [
        'ticket-delivery',
        '--event',
        'pr-merged',
        '--repo',
        'a/b',
        '--issues',
        '1,2',
        '--sha',
        'abc',
        '--dry-run',
      ],
    );
  });
});
