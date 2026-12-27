import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { extractQueueBlock, parseQueueItems } from '../mergeQueueParser.ts';

describe('mergeQueueParser', () => {
  it('extracts the Merge Queue section up to the next peer/higher heading', () => {
    const md = [
      '# Intro',
      '## Merge Queue',
      '1. [PR #10](https://github.com/acme/repo/pull/10) — base change',
      '   more context',
      '### Sub-notes',
      '2. [Issue #11](https://github.com/acme/repo/issues/11) — follow-up',
      '## Next Section',
      'Ignored text',
    ].join('\n');

    const block = extractQueueBlock(md);
    assert.ok(block);
    assert.equal(block.heading, '## Merge Queue');
    assert.equal(block.body.includes('Ignored text'), false);

    const items = parseQueueItems(block.body);
    assert.equal(items.length, 2);
    assert.equal(items[0]?.order, 1);
    assert.equal(items[0]?.linkedTarget, 'https://github.com/acme/repo/pull/10');
    assert.equal(items[1]?.linkedTarget, 'https://github.com/acme/repo/issues/11');
    assert.equal(extractQueueBlock('# No queue here'), null);
  });
});
