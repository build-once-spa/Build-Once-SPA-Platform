import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  MISSION_GLOSSARY_DICT,
  MISSION_GLOSSARY_TERMS,
  renderMissionGlossaryHtml,
} from '../missionGlossary.ts';

describe('examples/mission-console missionGlossary', () => {
  it('exposes defense terminology glossary and renders collapsible panel HTML', () => {
    assert.ok(MISSION_GLOSSARY_TERMS.some((t) => t.term === 'SCIF (Air-Gapped High-Side)'));
    assert.ok(Object.keys(MISSION_GLOSSARY_DICT).length >= 8);
    const html = renderMissionGlossaryHtml();
    assert.ok(html.includes('Terminology &amp; Plain-English Reference'));
  });
});
