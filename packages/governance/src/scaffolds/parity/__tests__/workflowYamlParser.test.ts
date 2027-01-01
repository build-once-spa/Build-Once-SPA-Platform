import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { collectDeclaredCheckContexts, parseWorkflowFile } from '../workflowYamlParser.ts';

describe('workflowYamlParser', () => {
  it('parses workflow name, job names, and reusable workflow uses', () => {
    const wf = parseWorkflowFile('ci.yml', [
      'name: "CI"',
      'jobs:',
      '  lint:',
      '    name: Typecheck & Lint',
      '    steps:',
      '      - name: Step Name Ignored',
      '  demos:',
      '    name: Demos',
      '    uses: ./.github/workflows/reusable-build.yml',
    ].join('\n'));
    const reusable = parseWorkflowFile('reusable-build.yml', [
      'name: Reusable',
      'jobs:',
      '  build:',
      '    name: Build',
    ].join('\n'));

    const { exact } = collectDeclaredCheckContexts([wf, reusable]);
    assert.equal(exact.has('Typecheck & Lint'), true);
    assert.equal(exact.has('Demos / Build'), true);
  });
});
