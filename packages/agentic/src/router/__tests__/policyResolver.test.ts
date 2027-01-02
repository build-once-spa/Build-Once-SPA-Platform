import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { matchesSimpleGlob, resolveEffectivePolicy } from '../policyResolver.ts';

describe('agentic router policyResolver', () => {
  it('matches POSIX globs and applies matching repo/path overrides', () => {
    assert.equal(matchesSimpleGlob('packages/agentic/src/index.ts', 'packages/agentic/**'), true);
    assert.equal(matchesSimpleGlob('packages/other/src/index.ts', 'packages/agentic/**'), false);

    const effective = resolveEffectivePolicy(
      {
        overrides: [
          {
            match: { repo: 'org/app', pathGlobs: ['packages/**'], roleTier: 'executor' },
            minFreedom: 'F2_OPEN_ROUTED_API',
            preferredTargetIds: ['byok-open-routed-payg'],
          },
        ],
      },
      {
        roleTier: 'executor',
        dataClassification: 'public-oss',
        repo: 'org/app',
        filePath: 'packages/a.ts',
      },
    );
    assert.equal(effective.minFreedom, 0.65);
    assert.equal(effective.preferredTargetIds.has('byok-open-routed-payg'), true);
  });
});
