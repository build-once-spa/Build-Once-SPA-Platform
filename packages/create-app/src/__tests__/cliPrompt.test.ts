import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { formatHelpText, promptFrameworkIfTty } from '#create-app/cliPrompt';

describe('cliPrompt', () => {
  it('formats usage text with all primary flags', () => {
    const text = formatHelpText();
    assert.match(text, /--framework/);
    assert.match(text, /--check-sync/);
    assert.match(text, /--sync-templates/);
  });

  it('returns undefined in non-TTY and resolves valid answers in TTY', async () => {
    assert.equal(await promptFrameworkIfTty({ cwd: process.cwd(), isTty: false }), undefined);
    const valid = await promptFrameworkIfTty({
      cwd: process.cwd(),
      isTty: true,
      promptAnswer: async () => 'vue',
    });
    assert.equal(valid, 'vue');

    const invalid = await promptFrameworkIfTty({
      cwd: process.cwd(),
      isTty: true,
      promptAnswer: async () => 'unknown',
    });
    assert.equal(invalid, undefined);
  });
});
