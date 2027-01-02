import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_GOVERNANCE_CONFIG } from '#config/defaults/governanceDefaults.ts';
import { createGovernanceServices } from '#cli/core/router.ts';
import { createTaskTrackerFromCli } from '../taskTrackerFactory.ts';

describe('createTaskTrackerFromCli', () => {
  it('requires Jira URL when provider is jira and constructs GitHub/Jira adapters cleanly', () => {
    const missingJira = createTaskTrackerFromCli(
      {
        command: 'ticket-delivery',
        flags: {},
        cwd: '.',
        services: createGovernanceServices({ resolveEnv: () => undefined }),
      },
      DEFAULT_GOVERNANCE_CONFIG.ticketSync,
      'jira',
    );
    assert.equal(missingJira.error?.statusCode, 400);

    const jiraOk = createTaskTrackerFromCli(
      {
        command: 'ticket-delivery',
        flags: { 'jira-url': 'https://jira.example.test', token: 'tok' },
        cwd: '.',
        services: createGovernanceServices(),
      },
      DEFAULT_GOVERNANCE_CONFIG.ticketSync,
      'jira',
    );
    assert.equal(jiraOk.adapter?.provider, 'jira');

    const ghOk = createTaskTrackerFromCli(
      {
        command: 'ticket-delivery',
        flags: { token: 'gh-tok' },
        cwd: '.',
        services: createGovernanceServices(),
      },
      DEFAULT_GOVERNANCE_CONFIG.ticketSync,
      'github',
    );
    assert.equal(ghOk.adapter?.provider, 'github');
  });
});
