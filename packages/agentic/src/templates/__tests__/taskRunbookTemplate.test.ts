import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_TASK_RUNBOOK_ENTRIES,
  DEFAULT_TASK_RUNBOOK_VARIABLES,
  checkTaskRunbookDrift,
  renderTaskRunbookTemplate,
} from '../taskRunbookTemplate.ts';

describe('templates taskRunbookTemplate', () => {
  it('should render default tasks with variable overrides and clean drift check', () => {
    assert.equal(DEFAULT_TASK_RUNBOOK_ENTRIES.length, 3);
    assert.equal(DEFAULT_TASK_RUNBOOK_VARIABLES['packageManager'], 'npm');
    const rendered = renderTaskRunbookTemplate({
      commandOverrides: { 'context-sync-check': ['npx build-once-agentic context check'] },
    });
    assert.equal(rendered.ok, true);
    assert.equal(checkTaskRunbookDrift(rendered.markdown, {
      commandOverrides: { 'context-sync-check': ['npx build-once-agentic context check'] },
    }).ok, true);
  });
});
