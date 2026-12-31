import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  extractRuleExampleSection,
  formatCompactExampleForPrompt,
  parseExamplesRef,
} from '../rfcExamplesParser.ts';

describe('rfcExamplesParser', () => {
  it('parses examplesRef and extracts Bad/Good sections without tripping on fenced headings', () => {
    assert.deepEqual(parseExamplesRef('examples/rfc-001.md#rfc-001-ts-no-any'), {
      filePath: 'examples/rfc-001.md',
      anchor: 'rfc-001-ts-no-any',
    });
    assert.deepEqual(parseExamplesRef('examples/rfc-001.md', 'RFC-001-TS-NO-ANY'), {
      filePath: 'examples/rfc-001.md',
      anchor: 'RFC-001-TS-NO-ANY',
    });
    assert.equal(parseExamplesRef(''), null);

    const md = [
      '## RFC-001-TS-NO-ANY',
      '',
      '**Counter-Example (Bad):**',
      '```md',
      '## Fake heading inside fence',
      'const x: any = 1;',
      '```',
      '',
      '**Example (Good):**',
      '```ts',
      'const x: unknown = 1;',
      '```',
      '',
      '## NEXT-RULE',
      'Other.',
    ].join('\n');

    const extracted = extractRuleExampleSection(md, 'rfc-001-ts-no-any');
    assert.ok(extracted !== null);
    assert.match(extracted.badSnippet ?? '', /Fake heading inside fence/);
    assert.match(extracted.goodSnippet ?? '', /const x: unknown = 1/);
    assert.match(formatCompactExampleForPrompt(extracted), /Bad:/);
  });
});
