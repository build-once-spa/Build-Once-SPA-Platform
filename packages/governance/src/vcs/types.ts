/** Supported version control backends for governance pre-push and stamp checks. */
export type VcsKind = 'git' | 'jj' | 'hg' | 'memory';

/** VCS-agnostic port for querying repository head, tree digest, branch, and working-tree state. */
export interface VcsPort {
  readonly kind: VcsKind;
  resolveHeadSha(rootDir: string): string | null;
  resolveTreeSha(rootDir: string, ref?: string): string | null;
  resolveBranch(rootDir: string): string | null;
  isWorkingTreeClean(rootDir: string): boolean;
  isProtectedRef(rootDir: string, ref?: string, protectedRefs?: readonly string[]): boolean;
  listChangedFiles(rootDir: string, baseRef?: string): readonly string[];
}
