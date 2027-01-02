import { GOVERNANCE_DEFAULTS } from '../governanceDefaults.ts';
import {
  CREATE_FIELD_MUTATION,
  RENAME_FIELD_MUTATION,
  graphQl,
  hasErrors,
} from './priorityScoreGraphql.ts';
import type { ResolvedPriorityScorePolicy } from '../types/policy.ts';
import type { BoardSnapshot, PriorityScoreDrift } from '../types/priorityScore.ts';
import type { TrackerFetchLike } from '../types/tracker.ts';

/** Mutable counters and drift sink for Priority Score field schema reconciliation. */
export interface EnsureFieldState {
  readonly drift: PriorityScoreDrift[];
  fieldsCreated: number;
  fieldsRenamed: number;
}

export const ensureScoreField = async (
  fetchImpl: TrackerFetchLike,
  url: string,
  board: BoardSnapshot,
  policy: ResolvedPriorityScorePolicy,
  state: EnsureFieldState,
  dryRun: boolean,
  timeoutMs: number,
): Promise<string | undefined> => {
  const existing = board.fields.find((field) => field.name === policy.fieldName);

  if (existing?.id) {
    if (existing.dataType === 'NUMBER') return existing.id;
    state.drift.push({
      kind: 'field-type', projectId: board.projectId, expected: `${policy.fieldName} NUMBER`,
      actual: `${existing.name ?? policy.fieldName} ${existing.dataType ?? GOVERNANCE_DEFAULTS.unknownValue}`,
    });
    return undefined;
  }

  const legacy = board.fields.find(
    (field) => field.id && field.name && policy.legacyFieldNames.includes(field.name),
  );
  if (legacy?.id) {
    if (legacy.dataType !== 'NUMBER') {
      state.drift.push({
        kind: 'field-type', projectId: board.projectId, expected: `${policy.fieldName} NUMBER`,
        actual: `${legacy.name ?? 'legacy'} ${legacy.dataType ?? GOVERNANCE_DEFAULTS.unknownValue}`,
      });
      return undefined;
    }
    if (dryRun) {
      state.drift.push({
        kind: 'field-rename', projectId: board.projectId, expected: policy.fieldName,
        actual: `${legacy.name} (legacy NUMBER field)`,
      });
      return legacy.id;
    }

    const renamed = await graphQl(fetchImpl, url, board.token, timeoutMs, RENAME_FIELD_MUTATION, {
      fieldId: legacy.id, name: policy.fieldName,
    });

    if (renamed.status >= 200 && renamed.status < 300 && !hasErrors(renamed.payload)) {
      state.fieldsRenamed += 1;
      return legacy.id;
    }

    state.drift.push({
      kind: 'mutation-failed', projectId: board.projectId, expected: `rename ${legacy.name} -> ${policy.fieldName}`,
      actual: `mutation failed (HTTP ${renamed.status})`,
    });
    return undefined;
  }

  if (dryRun) {
    state.drift.push({
      kind: 'field-create', projectId: board.projectId, expected: policy.fieldName, actual: 'missing',
    });
    return undefined;
  }
  const created = await graphQl(fetchImpl, url, board.token, timeoutMs, CREATE_FIELD_MUTATION, {
    projectId: board.projectId, name: policy.fieldName,
  });
  const createdField = created.payload.data?.createProjectV2Field?.projectV2Field;

  if (created.status >= 200 && created.status < 300 && !hasErrors(created.payload) && createdField?.id) {
    state.fieldsCreated += 1;
    return createdField.id;
  }
  state.drift.push({
    kind: 'mutation-failed', projectId: board.projectId, expected: `create ${policy.fieldName} NUMBER`,
    actual: `mutation failed (HTTP ${created.status})`,
  });
  return undefined;
};
