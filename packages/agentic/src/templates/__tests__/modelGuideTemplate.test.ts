import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_MODEL_COST_RULES,
  DEFAULT_MODEL_ROLE_TIERS,
  checkModelGuideDrift,
  renderModelGuideTemplate,
} from '../modelGuideTemplate.ts';

describe('templates modelGuideTemplate', () => {
  it('should render default tiers and cost rules and verify drift cleanly', () => {
    assert.equal(DEFAULT_MODEL_ROLE_TIERS.length, 3);
    assert.equal(DEFAULT_MODEL_COST_RULES.length, 4);
    const rendered = renderModelGuideTemplate({ variables: {} });
    assert.equal(rendered.ok, true);
    assert.equal(checkModelGuideDrift(rendered.markdown).ok, true);
  });
});
