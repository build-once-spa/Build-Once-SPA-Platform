import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ACTION_FEEDBACK_STYLES } from '../actionFeedbackStyles.ts';

describe('shared action-feedback styles', () => {
  it('uses design tokens and exposes busy, settled, error, and forced-colors selectors', () => {
    assert.ok(ACTION_FEEDBACK_STYLES.includes('.action-feedback-status'));
    assert.ok(ACTION_FEEDBACK_STYLES.includes('[data-action-state="busy"]'));
    assert.ok(ACTION_FEEDBACK_STYLES.includes('[data-action-state="settled"]'));
    assert.ok(ACTION_FEEDBACK_STYLES.includes('[data-action-state="error"]'));
    assert.ok(ACTION_FEEDBACK_STYLES.includes('var(--accent)'));
    assert.ok(ACTION_FEEDBACK_STYLES.includes('var(--danger)'));
    assert.equal(ACTION_FEEDBACK_STYLES.includes('animation:'), false);
    assert.ok(ACTION_FEEDBACK_STYLES.includes('@media (forced-colors: active)'));
  });
});
