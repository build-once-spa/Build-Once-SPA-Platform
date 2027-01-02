import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { attributeSophistication } from '#metrics/sophAttribution.ts';
import { formatSophAttributionCsv, formatSophAttributionMarkdown } from '../sophFormatter.ts';

describe('sophFormatter', () => {
  it('formats deterministic Markdown and CSV outputs', () => {
    const report = attributeSophistication({
      scope: 'format-test',
      firstAuthorMap: { 'src/a,b.ts': 'alice' },
      changes: [
        {
          filePath: 'src/a,b.ts',
          authorId: 'bob',
          isNewFile: false,
          sophDelta: 4,
        },
      ],
    });

    const md = formatSophAttributionMarkdown(report);
    assert.match(md, /Sophistication Attribution Report \(PASS\)/);
    assert.match(md, /\| `alice` \| 0 \| 0 \| 0 \| 2 \| 0 \| -2 \|/);
    assert.match(md, /\| `bob` \| 0 \| 0 \| 4 \| 0 \| 1 \| 5 \|/);

    const csv = formatSophAttributionCsv(report);
    const lines = csv.split('\n');
    assert.equal(lines.length, 2);
    assert.match(lines[1] ?? '', /^"src\/a,b\.ts",typescript,other-modified,bob,alice,4,0,0,4,2,1$/);
  });
});
