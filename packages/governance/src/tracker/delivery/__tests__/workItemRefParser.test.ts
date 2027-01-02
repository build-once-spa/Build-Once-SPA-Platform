import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { extractDeliveryWorkItemRefs, formatWorkItemRef, parseWorkItemRef } from '../workItemRefParser.ts';

describe('workItemRefParser', () => {
  it('parses Jira keys, GitHub owner/repo#N slugs, and local issue numbers', () => {
    const jira = parseWorkItemRef('PROJ-42');
    assert.deepEqual(jira, { provider: 'jira', key: 'PROJ-42', projectKey: 'PROJ' });
    if (jira) assert.equal(formatWorkItemRef(jira), 'PROJ-42');

    const gh = parseWorkItemRef('acme/web#9');
    assert.deepEqual(gh, {
      provider: 'github',
      owner: 'acme',
      repo: 'web',
      number: 9,
    });
    if (gh) assert.equal(formatWorkItemRef(gh), 'acme/web#9');

    const local = parseWorkItemRef('#15', { owner: 'acme', repo: 'web' });
    assert.deepEqual(local, {
      provider: 'github',
      owner: 'acme',
      repo: 'web',
      number: 15,
    });
    assert.equal(parseWorkItemRef('invalid-ref'), null);

    const extracted = extractDeliveryWorkItemRefs('Closes PROJ-42, Fixes #15, Closes PROJ-42', { owner: 'acme', repo: 'web' });
    assert.equal(extracted.length, 2);
  });
});
