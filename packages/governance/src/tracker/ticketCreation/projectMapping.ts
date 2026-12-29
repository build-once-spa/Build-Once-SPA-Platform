import type { RepoProjectRule, ResolvedProjectMembership } from './types.ts';

/** Canonical repository-owner to ProjectV2 board membership rules (`#249`). */
export const DEFAULT_REPO_PROJECT_RULES: readonly RepoProjectRule[] = [
  { prefix: 'bbcawodu/', projectIds: ['PVT_kwHOAPuoJM4BwLXn'] },
  { prefix: 'build-once-spa/', projectIds: ['PVT_kwHOAPuoJM4BwLXn', 'PVT_kwDOFg34Xs4BwLwu'] },
  { prefix: 'openwebclient/', projectIds: ['PVT_kwHOAPuoJM4BwLXn', 'PVT_kwDOFg35Hc4BwLwt'] },
];

/** Options passed to `resolveRequiredProjectMemberships`. */
export interface ResolveProjectMembershipOptions {
  readonly repo: string;
  readonly touchedRepos?: readonly string[];
  readonly actualProjectIds?: readonly string[];
  readonly projectMembershipOverride?: readonly string[];
  readonly repoProjectRules?: readonly RepoProjectRule[];
  readonly allowUnmappedRepo?: boolean;
}

const matchRepoRule = (repoSlug: string, rules: readonly RepoProjectRule[]): readonly string[] | null => {
  const normalized = repoSlug.trim().toLowerCase();
  if (!normalized.includes('/')) return null;

  for (const rule of rules) {
    const prefix = rule.prefix.trim().toLowerCase().replace(/\*+$/, '');
    if (prefix && normalized.startsWith(prefix)) {
      return rule.projectIds;
    }
  }

  return null;
};

/** Resolves required ProjectV2 memberships for a repo + cross-project touches, honoring explicit overrides. */
export const resolveRequiredProjectMemberships = (
  options: ResolveProjectMembershipOptions,
): ResolvedProjectMembership => {
  const rules = options.repoProjectRules ?? DEFAULT_REPO_PROJECT_RULES;
  const actualSet = new Set((options.actualProjectIds ?? []).map((id) => id.trim()).filter(Boolean));
  const overrideIds = (options.projectMembershipOverride ?? []).map((id) => id.trim()).filter(Boolean);

  if (overrideIds.length > 0) {
    const deduped = [...new Set(overrideIds)];
    const missing = deduped.filter((id) => !actualSet.has(id));
    return {
      ok: missing.length === 0,
      requiredProjectIds: deduped,
      missingProjectIds: missing,
      unmappedRepos: [],
      usedOverride: true,
    };
  }

  const required: string[] = [];
  const unmappedRepos: string[] = [];
  const candidates = [options.repo, ...(options.touchedRepos ?? [])].map((r) => r.trim()).filter(Boolean);

  for (const slug of [...new Set(candidates)]) {
    const matched = matchRepoRule(slug, rules);
    if (!matched) {
      unmappedRepos.push(slug);
      continue;
    }
    for (const id of matched) {
      if (!required.includes(id)) required.push(id);
    }
  }

  const missingProjectIds = required.filter((id) => !actualSet.has(id));
  const unmappedBlocked = !options.allowUnmappedRepo && unmappedRepos.length > 0;

  return {
    ok: !unmappedBlocked && missingProjectIds.length === 0,
    requiredProjectIds: required,
    missingProjectIds,
    unmappedRepos,
    usedOverride: false,
  };
};
