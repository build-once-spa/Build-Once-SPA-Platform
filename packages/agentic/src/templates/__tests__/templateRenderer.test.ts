import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  checkTemplateDrift,
  sanitizeTemplateText,
  substituteTemplatePlaceholders,
  validateRenderedTemplate,
} from '../templateRenderer.ts';

describe('templates templateRenderer', () => {
  it('should sanitize workstation paths, resolve placeholders, and validate budgets', () => {
    const samplePath = ['/Users', 'devuser', 'code'].join('/');
    const sanitized = sanitizeTemplateText(samplePath);
    assert.equal(sanitized.text, '~/code');
    assert.equal(sanitized.sanitizedCount, 1);

    const sub = substituteTemplatePlaceholders('Run {{cmd}}', { cmd: 'npm test' });
    assert.equal(sub.text, 'Run npm test');
    assert.deepEqual(sub.unresolved, []);

    const findings = validateRenderedTemplate('Clean {{missing}}', {
      label: 'unit',
      maxBytes: 1024,
      unresolvedPlaceholders: ['missing'],
    });
    assert.equal(findings.some((f) => f.code === 'unresolved-placeholder'), true);

    const drift = checkTemplateDrift(
      () => ({
        kind: 'model-guide',
        markdown: '# Ok\n',
        bytes: 5,
        maxBytes: 100,
        placeholdersResolved: [],
        sanitizedPathCount: 0,
        findings: [],
        ok: true,
      }),
      '# Ok\n',
    );
    assert.equal(drift.ok, true);
  });
});
