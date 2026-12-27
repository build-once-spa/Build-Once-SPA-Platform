import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  checkRepoQualityContract,
  renderChangesetPreviewComment,
  validatePrTemplateContent,
} from '../prContract.ts';

describe('prContract', () => {
  it('renders live preview comments with subpath URLs and verification status', () => {
    const comment = renderChangesetPreviewComment({
      previewUrl: 'https://preview.example.test',
      manifestUrl: 'https://preview.example.test/version.json',
      commitSha: '1234567890abcdef',
      subpaths: ['/bio/', 'finance'],
      verified: true,
    });
    assert.match(comment, /`\/bio\/`: https:\/\/preview\.example\.test\/bio\//);
    assert.match(comment, /`12345678`/);
    assert.match(comment, /Passed/);
  });

  it('validates PR templates from markdown and repository disk paths', async () => {
    assert.equal(validatePrTemplateContent('## Overview\n## Description\n', ['Overview', 'Description']).ok, true);
    assert.deepEqual(validatePrTemplateContent('## Overview\n', ['Overview', 'Testing Instructions']).missingSections, ['Testing Instructions']);

    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-pr-contract-'));
    try {
      const missingRes = await checkRepoQualityContract(dir);
      assert.equal(missingRes.ok, false);

      fs.mkdirSync(path.join(dir, '.github'), { recursive: true });
      fs.writeFileSync(path.join(dir, '.github/PULL_REQUEST_TEMPLATE.md'), '## Overview\n');
      const foundRes = await checkRepoQualityContract(dir, { requiredTemplateSections: ['Overview'] });
      assert.equal(foundRes.ok, true);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
