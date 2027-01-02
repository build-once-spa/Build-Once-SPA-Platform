import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

describe('shared build job artifacts contract & pilot workflow (#219)', () => {
  it('defines least-privilege reusable-shared-build.yml with SHA-keyed upload-artifact@v4', () => {
    const wfPath = path.join(ROOT_DIR, '.github/workflows/reusable-shared-build.yml');
    const yaml = fs.readFileSync(wfPath, 'utf8');

    assert.match(yaml, /workflow_call:/);
    assert.match(yaml, /permissions:\s*\n\s*contents:\s*read/);
    assert.match(yaml, /artifact-name:/);
    assert.match(yaml, /artifact-path:/);
    assert.match(yaml, /artifact-sha:/);
    assert.match(yaml, /uses:\s*actions\/upload-artifact@v4/);
    assert.doesNotMatch(yaml, /secrets:/);
  });

  it('pilots reusable-shared-build.yml in build-once-delivery.yml while preserving required checks and fork-PR isolation', () => {
    const deliveryPath = path.join(ROOT_DIR, '.github/workflows/build-once-delivery.yml');
    const yaml = fs.readFileSync(deliveryPath, 'utf8');

    assert.match(yaml, /^name:\s*CI & Deploy$/m);
    assert.match(yaml, /uses:\s*\.\/\.github\/workflows\/reusable-shared-build\.yml/);
    assert.match(yaml, /artifact-name:\s*platform-demos-dist-\$\{\{\s*github\.sha\s*\}\}/);
    for (const requiredJob of [
      'typecheck-and-lint:',
      'shared-build:',
      'coverage-and-integration-gate:',
      'browser-e2e:',
      'cdk-synth:',
      'deploy-firebase-preview:',
      'deploy-firebase:',
      'deploy-pages:',
    ]) {
      assert.ok(yaml.includes(requiredJob), `Missing required job "${requiredJob}"`);
    }
    assert.equal(yaml.includes('pr-quality-and-security-gate:'), false);
    assert.doesNotMatch(yaml, /needs:\s*\[typecheck-and-lint\]/);
    assert.doesNotMatch(yaml, /needs:\s*\[typecheck-and-lint,\s*coverage-and-integration-gate\]/);
    assert.match(yaml, /shared-build:\s*\n\s*name:\s*Demos\s*\n\s*if:/);
    assert.match(yaml, /coverage-and-integration-gate:\s*\n\s*name:\s*Coverage & Integration\s*\n\s*if:/);
    assert.match(yaml, /cdk-synth:\s*\n\s*name:\s*CDK Synth\s*\n\s*if:/);
    assert.match(yaml, /browser-e2e:\s*\n\s*name:\s*Browser E2E\s*\n\s*needs:\s*\[shared-build,\s*build-packages,\s*changes\]/);
    assert.match(yaml, /deploy-firebase-preview:\s*\n\s*name:\s*Firebase Preview\s*\n\s*needs:\s*\[shared-build,\s*changes\]/);
    assert.match(yaml, /github\.event\.pull_request\.head\.repo\.full_name\s*==\s*github\.repository/);
    assert.equal(
      (yaml.match(/needs:\s*\[shared-build,\s*typecheck-and-lint,\s*coverage-and-integration-gate,\s*browser-e2e,\s*cdk-synth\]/g) ?? []).length,
      2,
    );
    const fastGatesYaml = fs.readFileSync(path.join(ROOT_DIR, '.github/workflows/pr-fast-gates.yml'), 'utf8');
    assert.match(fastGatesYaml, /^name:\s*PR Fast Gates$/m);
    assert.match(fastGatesYaml, /pr-fast-gates:\s*\n\s*name:\s*PR Fast Gates/);
    assert.match(fastGatesYaml, /check-changeset/);
    assert.match(fastGatesYaml, /ticket-delivery/);
    assert.match(fastGatesYaml, /rfc-score/);
  });

  it('documents duplication inventory, guardrails, fork-PR isolation, and rollback in docs/reference/shared-build-artifact-contract.md', () => {
    const docPath = path.join(ROOT_DIR, 'docs/reference/shared-build-artifact-contract.md');
    const md = fs.readFileSync(docPath, 'utf8');

    assert.match(md, /Duplication Inventory/i);
    assert.match(md, /No-Adopt Guardrails/i);
    assert.match(md, /Fork-PR Untrusted-Artifact Isolation/i);
    assert.match(md, /Rollback Path/i);
  });
});
