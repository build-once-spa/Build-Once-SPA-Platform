import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  extractCliCommandsFromText,
  extractPathsFromText,
  extractPinsFromText,
  parseSkillFrontmatter,
} from '../scanHelpers.ts';

describe('inventory scanHelpers', () => {
  it('parses frontmatter and flags missing required fields', () => {
    const valid = parseSkillFrontmatter('---\nname: rfc-audit\ndescription: Audits RFCs\nrfc-pin: v2.49\n---\nBody');
    assert.equal(valid.valid, true);
    assert.equal(valid.fields['name'], 'rfc-audit');

    const invalid = parseSkillFrontmatter('# No frontmatter');
    assert.equal(invalid.valid, false);
    assert.deepEqual(invalid.missingFields, ['frontmatter', 'name', 'description']);
  });

  it('extracts relative paths, pins, and CLI invocations while ignoring URLs', () => {
    const text = [
      'See [doc](./guide.md) and [web](https://example.com) and `scripts/run.ts`.',
      'Pin RFC-001 v2.16 and manifest=v2.34 and @build-once-spa/agentic@0.18.1.',
      'Run `build-once-agentic context check` and `build-once-agentic bogus`.',
    ].join('\n');

    assert.deepEqual(extractPathsFromText(text), ['./guide.md', 'scripts/run.ts']);
    const pins = extractPinsFromText(text);
    assert.equal(pins.some((p) => p.target === 'rfc-001' && p.version === 'v2.16'), true);
    assert.equal(pins.some((p) => p.target === 'manifest' && p.version === 'v2.34'), true);
    assert.deepEqual(extractCliCommandsFromText(text), ['bogus', 'context check']);
  });
});
