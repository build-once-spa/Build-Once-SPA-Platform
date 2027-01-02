import { extractClosingTicketRefs } from '#pr/prGate.ts';
import type { WorkItemRef } from '../types/taskTracker.ts';

const JIRA_KEY_PATTERN = /^([A-Z][A-Z0-9_]{1,15})-(\d+)$/;
const GITHUB_FULL_PATTERN = /^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)#(\d+)$/;
const LOCAL_NUM_PATTERN = /^#?(\d+)$/;

/** Formats a canonical `WorkItemRef` into its human-readable token (`owner/repo#42` or `PROJ-123`). */
export const formatWorkItemRef = (ref: WorkItemRef): string => {
  return ref.provider === 'jira' ? ref.key : `${ref.owner}/${ref.repo}#${ref.number}`;
};

/** Parses a Jira key (`PROJ-123`), GitHub slug (`owner/repo#42`), or local issue number (`#42`). */
export const parseWorkItemRef = (
  raw: string,
  defaultRepo?: { readonly owner: string; readonly repo: string },
): WorkItemRef | null => {
  const token = raw.trim();
  if (!token) return null;

  const jiraMatch = JIRA_KEY_PATTERN.exec(token);
  if (jiraMatch?.[1] && jiraMatch[2]) {
    const num = Number(jiraMatch[2]);
    if (!Number.isSafeInteger(num) || num <= 0) return null;
    return { provider: 'jira', key: `${jiraMatch[1]}-${num}`, projectKey: jiraMatch[1] };
  }

  const ghMatch = GITHUB_FULL_PATTERN.exec(token);
  if (ghMatch?.[1] && ghMatch[2] && ghMatch[3]) {
    const num = Number(ghMatch[3]);
    if (!Number.isSafeInteger(num) || num <= 0) return null;
    return {
      provider: 'github',
      owner: ghMatch[1],
      repo: ghMatch[2],
      number: num,
    };
  }

  const localMatch = defaultRepo ? LOCAL_NUM_PATTERN.exec(token) : null;
  if (localMatch?.[1] && defaultRepo) {
    const num = Number(localMatch[1]);
    if (!Number.isSafeInteger(num) || num <= 0) return null;
    return {
      provider: 'github',
      owner: defaultRepo.owner,
      repo: defaultRepo.repo,
      number: num,
    };
  }

  return null;
};

/** Extracts deduplicated `WorkItemRef` entries referenced by closing keywords in text. */
export const extractDeliveryWorkItemRefs = (
  text: string,
  defaultRepo?: { readonly owner: string; readonly repo: string },
): WorkItemRef[] => {
  const seen = new Set<string>();
  const refs: WorkItemRef[] = [];

  for (const token of extractClosingTicketRefs(text)) {
    const parsed = parseWorkItemRef(token, defaultRepo);
    if (!parsed) continue;
    const key = formatWorkItemRef(parsed);
    if (seen.has(key)) continue;
    seen.add(key);
    refs.push(parsed);
  }

  return refs;
};
