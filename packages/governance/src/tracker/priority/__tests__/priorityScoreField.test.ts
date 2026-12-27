import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ensureScoreField, type EnsureFieldState } from '../priorityScoreField.ts';
import { resolvePriorityScorePolicy } from '../priorityScorePolicy.ts';

describe('ensureScoreField', () => {
  const policy = resolvePriorityScorePolicy();

  it('renames legacy NUMBER fields and creates missing score fields when not dryRun', async () => {
    const state: EnsureFieldState = { drift: [], fieldsCreated: 0, fieldsRenamed: 0 };
    const renamedId = await ensureScoreField(
      async () => new Response(JSON.stringify({ data: { updateProjectV2Field: { projectV2Field: { id: 'F1' } } } }), { status: 200 }),
      'https://api.example.test/graphql',
      { projectId: 'P1', fields: [{ id: 'F1', name: 'Score', dataType: 'NUMBER' }], items: [] },
      policy,
      state,
      false,
      5000,
    );
    assert.equal(renamedId, 'F1');
    assert.equal(state.fieldsRenamed, 1);

    const dryCreateState: EnsureFieldState = { drift: [], fieldsCreated: 0, fieldsRenamed: 0 };
    const dryId = await ensureScoreField(
      async () => new Response('{}', { status: 200 }),
      'https://api.example.test/graphql',
      { projectId: 'P2', fields: [], items: [] },
      policy,
      dryCreateState,
      true,
      5000,
    );
    assert.equal(dryId, undefined);
    assert.equal(dryCreateState.drift[0]?.kind, 'field-create');
  });
});
