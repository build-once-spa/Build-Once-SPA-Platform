import { isProtectedVcsRef } from './protectedRef.ts';
import type { VcsPort } from './types.ts';

/** Mutable snapshot state used by `createInMemoryVcsAdapter`. */
export interface InMemoryVcsState {
  readonly headSha: string | null;
  readonly treeSha: string | null;
  readonly branch: string | null;
  readonly clean: boolean;
  readonly changedFiles: readonly string[];
}

/** Creates an in-memory `VcsPort` for deterministic unit and harness testing. */
export const createInMemoryVcsAdapter = (
  initial: Partial<InMemoryVcsState> = {},
): VcsPort & { setState(next: Partial<InMemoryVcsState>): void } => {
  let state: InMemoryVcsState = {
    headSha: initial.headSha ?? '0000000000000000000000000000000000000000',
    treeSha: initial.treeSha ?? '1111111111111111111111111111111111111111',
    branch: initial.branch ?? 'main',
    clean: initial.clean ?? true,
    changedFiles: initial.changedFiles ?? [],
  };
  return {
    kind: 'memory',
    resolveHeadSha: () => state.headSha,
    resolveTreeSha: () => state.treeSha,
    resolveBranch: () => state.branch,
    isWorkingTreeClean: () => state.clean,
    isProtectedRef: (_rootDir, ref, protectedRefs) => isProtectedVcsRef(ref ?? state.branch, protectedRefs),
    listChangedFiles: () => state.changedFiles,
    setState: (next) => {
      state = { ...state, ...next };
    },
  };
};
