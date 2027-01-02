import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { renderHandoffArtifactTemplate } from '../workLogTemplate.ts';

describe('renderHandoffArtifactTemplate', () => {
  it('renders detailed, concise, and disabled workLog template variants', () => {
    const detailed = renderHandoffArtifactTemplate({
      enabled: true,
      verbosity: 'detailed',
      delimiter: '---',
      requireScriptLinks: true,
    });
    assert.match(detailed, /Checkpoint 1/);
    assert.match(detailed, /script\.py/);
    assert.match(detailed, /detailed report with candidate PR links/);

    const concise = renderHandoffArtifactTemplate({
      enabled: true,
      verbosity: 'concise',
      delimiter: '***',
      requireScriptLinks: false,
    });
    assert.match(concise, /Completion end-state: PR links, changes/);
    assert.equal(concise.includes('script.py'), false);

    const disabled = renderHandoffArtifactTemplate({ enabled: false });
    assert.match(disabled, /- start: read ticket scope/);
    assert.equal(disabled.includes('Checkpoint 1'), false);
  });
});
