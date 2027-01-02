import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_PR_POLICY } from '#config/defaults/changesetDefaults.ts';
import {
  collectUiDependencyBumps,
  extractMarkdownSection,
  resolveAffectedSurfaces,
  surfaceExemptInBody,
  surfaceMentionedInSection,
} from '../visualEvidenceHelpers.ts';

describe('visualEvidenceHelpers', () => {
  it('collects UI dependency bumps from package.json and lockfile diffs', () => {
    const bumps = collectUiDependencyBumps(
      [
        {
          path: 'package-lock.json',
          patch: ' "node_modules/@openwebclient/player": {\n+  "version": "1.2.0"\n }\n',
        },
        {
          path: 'package.json',
          patch: '+"shared-browser-client-components": "^2.0.0"\n',
        },
      ],
      DEFAULT_PR_POLICY.visualEvidence,
    );
    assert.deepEqual(bumps, ['@openwebclient/player', 'shared-browser-client-components']);
  });

  it('resolves affected surfaces, section mentions, and per-surface exemptions', () => {
    const inferred = resolveAffectedSurfaces(
      ['examples/bio/src/a.ts', 'examples/finance/src/b.ts'],
      DEFAULT_PR_POLICY.visualEvidence,
    );
    assert.equal(inferred.length, 2);

    const section = extractMarkdownSection('## Visual\nBio surface updated\n## Next\nx', /^##\s+Visual/m);
    assert.ok(section);
    assert.equal(surfaceMentionedInSection(section, { id: 'bio', label: 'Bio', globs: [] }), true);
    assert.equal(surfaceExemptInBody('No visual change (bio): spacing unchanged.', {
      id: 'bio',
      label: 'Bio',
      globs: [],
    }), true);
  });
});
