import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  INLINE_EXAMPLE_MAX_DISTANCE_LINES,
  checkRfcInlineLinks,
  checkRfcInlineLinksInContent,
} from '../rfcInlineLinksCheck.ts';
import {
  RFC_INLINE_LINKS_MODE,
  RFC_INLINE_LINK_VIOLATION_CODE,
  isRfcInlineLinkViolationCode,
  isRfcInlineLinksMode,
} from '../rfcInlineLinksEnums.ts';

describe('rfc/rfcInlineLinksCheck', () => {
  it('validates closed-world enum guards', () => {
    assert.equal(isRfcInlineLinksMode('error'), true);
    assert.equal(isRfcInlineLinksMode('bogus'), false);
    assert.equal(isRfcInlineLinkViolationCode(RFC_INLINE_LINK_VIOLATION_CODE.BUNDLED_EXAMPLES_DUMP), true);
    assert.equal(isRfcInlineLinkViolationCode('BOGUS'), false);
    assert.equal(INLINE_EXAMPLE_MAX_DISTANCE_LINES, 8);
  });

  it('passes when active rules are declared in headings with inline examples/ links within 8 lines', () => {
    const content = [
      '# RFC-001',
      '',
      '### `RFC-001-STRICT-TSCONFIG`',
      'Always enable strict tsconfig.',
      'See [example](./examples/strict-tsconfig.md).',
      '',
      '### `RFC-001-NO-ANY`',
      'Never use any.',
      'Example: [no-any](./examples/no-any.md).',
    ].join('\n');

    const res = checkRfcInlineLinks({
      files: [{
        filePath: 'rfcs/rfc-001/README.md',
        content,
        activeRuleCodes: ['RFC-001-STRICT-TSCONFIG', 'RFC-001-NO-ANY'],
      }],
    });
    assert.equal(res.ok, true);
    assert.equal(res.rulesChecked, 2);
    assert.equal(res.violations.length, 0);
  });

  it('flags bundled top-of-file **Rule Examples:** dumps, missing headings, and distant example links', () => {
    const content = [
      '# RFC-001',
      '**Rule Examples:** [all](./examples/all.md)',
      '',
      '### `RFC-001-STRICT-TSCONFIG`',
      '1', '2', '3', '4', '5', '6', '7', '8', '9',
      'Too far: [example](./examples/strict-tsconfig.md).',
    ].join('\n');

    const hits = checkRfcInlineLinksInContent('rfcs/rfc-001/README.md', content, [
      'RFC-001-STRICT-TSCONFIG',
      'RFC-001-MISSING-RULE',
    ]);
    const codes = hits.map((h) => h.code);
    assert.ok(codes.includes(RFC_INLINE_LINK_VIOLATION_CODE.BUNDLED_EXAMPLES_DUMP));
    assert.ok(codes.includes(RFC_INLINE_LINK_VIOLATION_CODE.MISSING_INLINE_EXAMPLE_LINK));
    assert.ok(codes.includes(RFC_INLINE_LINK_VIOLATION_CODE.MISSING_RULE_HEADING));
  });

  it('supports warn and off modes', () => {
    const warnRes = checkRfcInlineLinks({
      mode: RFC_INLINE_LINKS_MODE.WARN,
      files: [{
        filePath: 'rfcs/rfc-001/README.md',
        content: '**Rule Examples:**',
        activeRuleCodes: [],
      }],
    });
    assert.equal(warnRes.ok, true);
    assert.equal(warnRes.warnings.length, 1);

    const offRes = checkRfcInlineLinks({
      mode: RFC_INLINE_LINKS_MODE.OFF,
      files: [{
        filePath: 'rfcs/rfc-001/README.md',
        content: '**Rule Examples:**',
        activeRuleCodes: [],
      }],
    });
    assert.equal(offRes.ok, true);
    assert.equal(offRes.filesChecked, 0);
  });
});
