import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { checkUxFloorTemplates } from '../uxFloorTemplateCheck.ts';

describe('uxFloorTemplateCheck', () => {
  it('flags icon-only buttons without aria-label, aria-labelledby, or title', () => {
    const html = '<button><svg></svg></button><button title="Settings">⚙</button><button aria-label="Search">${icon}</button>';
    const hits = checkUxFloorTemplates(html, 'src/nav.html');
    assert.equal(hits.length, 1);
    assert.match(hits[0] ?? '', /missing aria-label/);
  });
});
