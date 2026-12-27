import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { adfToText, isJiraClosedStatus, textToAdf } from '../jiraAdf.ts';

describe('jiraAdf', () => {
  it('round-trips multiline text via ADF and classifies closed Jira statuses', () => {
    const adf = textToAdf('Line one\n\nLine two');
    assert.equal(adf['type'], 'doc');
    assert.equal(adfToText(adf), 'Line one\nLine two');
    assert.equal(adfToText('plain'), 'plain');
    assert.equal(adfToText(null), '');

    assert.equal(isJiraClosedStatus({ statusCategory: { key: 'done' } }), true);
    assert.equal(isJiraClosedStatus({ name: 'Resolved' }), true);
    assert.equal(isJiraClosedStatus({ name: 'In Progress' }), false);
    assert.equal(isJiraClosedStatus(undefined), false);
  });
});
