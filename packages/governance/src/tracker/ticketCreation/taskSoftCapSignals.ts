import type { TicketCreationInput } from './types.ts';

const TSHIRT_POINTS: Readonly<Record<string, number>> = {
  xs: 1,
  s: 2,
  m: 3,
  l: 5,
  xl: 8,
};
const NON_REPO_PREFIXES = new Set([
  'src', 'dist', 'bin', 'lib', 'docs', 'tests', 'packages', 'examples', 'tools',
  'node_modules', 'http', 'https', 'application', 'text', 'image', 'and', 'or', 'ci', 'ui', 'ux', 'qa', 'dev', 'roi',
]);

/** Extracts the Markdown body under a `## <heading>` section up to the next `##` heading. */
export const extractMarkdownSection = (body: string, heading: string): string | null => {
  const lines = body.split('\n');
  const startRe = new RegExp(`^##\\s+${heading.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*$`, 'i');
  const idx = lines.findIndex((line) => startRe.test(line.trim()));
  if (idx < 0) return null;

  const collected: string[] = [];
  for (let i = idx + 1; i < lines.length; i += 1) {
    const line = lines[i] ?? '';
    if (/^##\s+/.test(line.trim())) break;
    collected.push(line);
  }
  return collected.join('\n');
};

/** Returns true when `## Indivisible Rationale` contains both a non-empty reason and an owner. */
export const hasValidIndivisibleRationale = (body: string): boolean => {
  const section = extractMarkdownSection(body, 'Indivisible Rationale');
  if (!section) return false;
  const hasOwner = /(?:owner\s*:\s*\S+|@[a-z0-9][a-z0-9-]*)/i.test(section);
  const remainder = section
    .replace(/\bowner\s*:\s*\S+/gi, '')
    .replace(/@[a-z0-9][a-z0-9-]*/gi, '')
    .replace(/\breason\s*:/gi, '')
    .replace(/[-*`:\s]/g, '');
  return hasOwner && remainder.length >= 3 && !/^(?:tbd|na|none)$/i.test(remainder);
};

const parseEffortToken = (raw: string | undefined): number | undefined => {
  if (!raw) return undefined;
  const token = raw.trim().toLowerCase();
  if (token in TSHIRT_POINTS) return TSHIRT_POINTS[token];
  const match = /^(\d+(?:\.\d+)?)\s*(?:pts?)?$/.exec(token);
  return match?.[1] ? Number(match[1]) : undefined;
};

/** Resolves explicit or label-derived effort points from a ticket creation payload. */
export const resolveEffortPoints = (input: TicketCreationInput): number | undefined => {
  if (typeof input.boardFields?.effortPoints === 'number' && Number.isFinite(input.boardFields.effortPoints)) {
    return input.boardFields.effortPoints;
  }
  for (const label of input.labels) {
    const m = /^(?:effort|points):(.+)$/i.exec(label.trim());
    const parsed = parseEffortToken(m?.[1]);
    if (parsed !== undefined) return parsed;
  }
  return parseEffortToken(input.boardFields?.effort);
};

/** Resolves unique repository count across explicit `repoCount`, `touchedRepos`, and Markdown `owner/repo` mentions. */
export const resolveRepoCount = (input: TicketCreationInput): number => {
  if (typeof input.repoCount === 'number' && Number.isFinite(input.repoCount)) return input.repoCount;

  const repos = new Set<string>();
  for (const slug of [input.repo, ...(input.touchedRepos ?? [])]) {
    const norm = slug.trim().toLowerCase();
    if (norm.includes('/')) repos.add(norm);
  }

  for (const m of input.body.matchAll(/(?:github\.com\/|(?:^|[\s,`(]))([a-z0-9][a-z0-9-]{1,38}\/[a-z0-9][a-z0-9._-]{1,99})(?=$|[\s,`.)\]])/gim)) {
    const slug = (m[1] ?? '').toLowerCase();
    const [owner] = slug.split('/');
    if (owner && !NON_REPO_PREFIXES.has(owner) && !/\.(?:ts|js|mjs|md|json|ya?ml)$/i.test(slug)) repos.add(slug);
  }
  return repos.size;
};

/** Resolves acceptance criteria checkbox count under `## Acceptance Criteria` (or full body when omitted). */
export const resolveCriteriaCount = (input: TicketCreationInput): number => {
  if (typeof input.acceptanceCriteriaCount === 'number' && Number.isFinite(input.acceptanceCriteriaCount)) {
    return input.acceptanceCriteriaCount;
  }
  const target = extractMarkdownSection(input.body, 'Acceptance Criteria') ?? input.body;
  return (target.match(/^\s*[-*]\s+\[[ xX]\]/gm) ?? []).length;
};

/** Resolves distinct multi-phase references (`Phase 1`, `Phase 2`, ...) from explicit counts or Markdown body. */
export const resolvePhaseCount = (input: TicketCreationInput): number => {
  if (typeof input.phaseCount === 'number' && Number.isFinite(input.phaseCount)) return input.phaseCount;
  const phases = new Set<string>();
  for (const m of input.body.matchAll(/\bphase\s+(\d+|[ivx]+)\b/gi)) {
    if (m[1]) phases.add(m[1].toLowerCase());
  }
  return phases.size;
};
