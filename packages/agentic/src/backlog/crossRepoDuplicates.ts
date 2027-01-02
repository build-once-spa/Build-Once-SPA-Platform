import type { CrossRepoDuplicateGroup, DuplicateIssueRef } from './types/drift.ts';
import { tokenizeBacklogText } from './titleBodyMismatch.ts';
import { BACKLOG_ISSUE_STATE } from './auditIssueStateEnums.ts';
import { BACKLOG_DEFAULTS } from './backlogDefaults.ts';
import type { BacklogIssueInput } from './types/audit.ts';

const jaccardSimilarity = (a: ReadonlySet<string>, b: ReadonlySet<string>): number => {
  if (a.size === 0 || b.size === 0) return 0;

  let intersection = 0;
  for (const token of a) {
    if (b.has(token)) intersection += 1;
  }

  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : Math.round((intersection / union) * 100) / 100;
};

const clusterDuplicatePairs = (
  openItems: readonly BacklogIssueInput[],
  tokenSets: readonly ReadonlySet<string>[],
  threshold: number,
): { readonly parent: number[]; readonly pairSims: number[] } => {
  const parent = openItems.map((_, idx) => idx);
  const pairSims: number[] = [];

  const find = (x: number): number => {
    let cur = x;
    while (parent[cur] !== cur) cur = parent[cur] ?? cur;
    return cur;
  };

  for (let i = 0; i < openItems.length; i += 1) {
    for (let j = i + 1; j < openItems.length; j += 1) {
      const itemA = openItems[i];
      const itemB = openItems[j];
      const setA = tokenSets[i];
      const setB = tokenSets[j];
      if (!itemA || !itemB || !setA || !setB || itemA.repo === itemB.repo) continue;

      const sim = jaccardSimilarity(setA, setB);
      if (sim < threshold) continue;

      pairSims.push(sim);
      const rootA = find(i);
      const rootB = find(j);
      if (rootA !== rootB) parent[rootB] = rootA;
    }
  }

  return { parent, pairSims };
};

/** Detects duplicate open issues for the same normalized topic across different repositories. */
export const detectCrossRepoDuplicates = (
  items: readonly BacklogIssueInput[],
  threshold: number = BACKLOG_DEFAULTS.DUPLICATE_SIMILARITY_THRESHOLD,
): readonly CrossRepoDuplicateGroup[] => {
  const openItems = items
    .filter((item) => (item.state ?? BACKLOG_DEFAULTS.DEFAULT_ISSUE_STATE).toUpperCase() === BACKLOG_ISSUE_STATE.OPEN)
    .sort((a, b) => a.repo.localeCompare(b.repo) || a.number - b.number);

  const tokenSets = openItems.map((item) => new Set(tokenizeBacklogText(item.title)));
  const { parent, pairSims } = clusterDuplicatePairs(openItems, tokenSets, threshold);

  const clusters = new Map<number, number[]>();
  for (let i = 0; i < openItems.length; i += 1) {
    let root = i;
    while (parent[root] !== root) root = parent[root] ?? root;

    const group = clusters.get(root) ?? [];
    group.push(i);
    clusters.set(root, group);
  }

  const groups: CrossRepoDuplicateGroup[] = [];
  for (const indices of clusters.values()) {
    if (indices.length < 2) continue;

    const refs: DuplicateIssueRef[] = indices.map((idx) => {
      const item = openItems[idx];
      return {
        repo: item?.repo ?? '',
        number: item?.number ?? 0,
        title: item?.title ?? '',
        ...(item?.url ? { url: item.url } : {}),
      };
    });
    const repos = new Set(refs.map((r) => r.repo));
    if (repos.size < 2) continue;

    const topicKey = [...(tokenSets[indices[0] ?? 0] ?? [])].sort().slice(0, 5).join('-') || 'duplicate-topic';
    const minSim = Math.min(...pairSims.filter((s) => s >= threshold));

    groups.push({
      topicKey,
      similarity: Number.isFinite(minSim) ? minSim : threshold,
      items: refs,
      detail: `Found ${refs.length} open issues across ${repos.size} repositories matching topic "${topicKey}".`,
    });
  }

  return groups.sort((a, b) => a.topicKey.localeCompare(b.topicKey));
};
