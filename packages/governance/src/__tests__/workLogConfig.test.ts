import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_GOVERNANCE_CONFIG, mergeGovernanceConfig } from '../config/index.ts';
import { renderHandoffArtifactTemplate, validateHandoffArtifacts } from '../handoff/index.ts';

describe('configurable workLog policy', () => {
  it('defaults to enabled detailed work-log baseline with --- delimiter and script links', () => {
    assert.deepEqual(DEFAULT_GOVERNANCE_CONFIG.workLog, {
      enabled: true,
      verbosity: 'detailed',
      delimiter: '---',
      requireScriptLinks: true,
    });
  });
  it('supports false, true, and thin object overrides', () => {
    const off = mergeGovernanceConfig(DEFAULT_GOVERNANCE_CONFIG, { workLog: false });
    const on = mergeGovernanceConfig(DEFAULT_GOVERNANCE_CONFIG, { workLog: true });
    const custom = mergeGovernanceConfig(DEFAULT_GOVERNANCE_CONFIG, {
      workLog: {
        verbosity: 'concise',
        delimiter: '***',
        requireScriptLinks: false,
      }
    });
    assert.equal(off.workLog.enabled, false);
    assert.equal(on.workLog.enabled, true);
    assert.deepEqual(custom.workLog, {
      enabled: true,
      verbosity: 'concise',
      delimiter: '***',
      requireScriptLinks: false,
    });
  });
  it('validates disjoint values and fields at runtime', () => {
    const invalid: unknown[] = [
      null,
      [],
      'yes',
      42,
      { unknown: true },
      { verbosity: 'loud' },
      { delimiter: 1 },
      { requireScriptLinks: 'yes' },
    ];
    for (const workLog of invalid) {
      assert.throws(() => mergeGovernanceConfig(DEFAULT_GOVERNANCE_CONFIG, { workLog: workLog as never }), /Invalid workLog config/);
    }
  });
  it('renders default, disabled, concise/custom delimiter/script-less templates', () => {
    const defaultTemplate = renderHandoffArtifactTemplate();
    assert.equal(validateHandoffArtifacts(defaultTemplate).ok, true);
    assert.match(defaultTemplate, /\*\*Running:\*\*/);
    assert.match(defaultTemplate, /\n  - \*\*Why:\*\* <brief reason>/);
    assert.match(defaultTemplate, /- Checkpoint 1 - <title>:/);
    assert.match(defaultTemplate, /Start each checkpoint with `Checkpoint # - title`/);
    assert.match(defaultTemplate, /Detailed report/i);
    assert.match(defaultTemplate, /\*\*Pre-Execution Plan Step Summary:\*\*/);
    assert.match(defaultTemplate, /semi-detailed ordered bullet list/);
    assert.match(defaultTemplate, /No tool call, branch, code edit, or mutation/);
    assert.match(defaultTemplate, /updated summary before the next action/);
    assert.match(defaultTemplate, /package release\/publish PR/);
    assert.match(defaultTemplate, /changeset-release\/main/);
    const disabled = renderHandoffArtifactTemplate({ enabled: false });
    assert.equal(validateHandoffArtifacts(disabled).ok, true);
    assert.match(disabled, /\*\*Pre-Execution Plan Step Summary:\*\*/);
    assert.doesNotMatch(disabled, /Separate completed checkpoints/);
    assert.doesNotMatch(disabled, /\*\*Running:\*\*/);
    const concise = renderHandoffArtifactTemplate({
      enabled: true,
      verbosity: 'concise',
      delimiter: '***',
      requireScriptLinks: false,
    });
    assert.equal(validateHandoffArtifacts(concise).ok, true);
    assert.match(concise, /Completion end-state: PR links/);
    assert.match(concise, /`\*\*\*` delimiter/);
    assert.doesNotMatch(concise, /link to executed script/);
  });
});
