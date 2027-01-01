import type { ChangesetFileDiff } from '../changeset/types.ts';
import type { VisualEvidenceSurfaceConfig } from '../config/types/changesetPolicy.ts';
import type { ResolvedGovernanceConfig } from '../config/types/resolved.ts';
import { matchesGlobPatterns } from '../rfc/rfcRuleEvaluator.ts';

const AUTO_SURFACE_RE = /^(?:examples|apps)\/([^/]+)\//i;
const MANIFEST_OBJECT_HEADER_RE = /^\s*"([^"]+)"\s*:\s*\{/;
const MANIFEST_KEY_RE = /^\s*"([^"]+)"\s*:/;
const DEPENDENCY_NAME_RE = /^(?:@[a-z0-9._-]+\/)?[a-z0-9._-]+$/i;

const normalizeDependencyName = (rawKey: string): string | null => {
  let key = rawKey.trim();
  if (key.startsWith('node_modules/')) key = key.slice('node_modules/'.length);
  const nestedMarker = '/node_modules/';
  if (key.includes(nestedMarker)) key = key.slice(key.lastIndexOf(nestedMarker) + nestedMarker.length);
  return DEPENDENCY_NAME_RE.test(key) ? key : null;
};

/** Collects UI-affecting dependency package bumps from manifest/lockfile diffs (`PM-010`). */
export const collectUiDependencyBumps = (
  changedFiles: readonly ChangesetFileDiff[],
  policy: ResolvedGovernanceConfig['prPolicy']['visualEvidence'],
): string[] => {
  const names = new Set<string>();
  for (const file of changedFiles) {
    if (!file.patch) continue;
    if (!matchesGlobPatterns(file.path, policy.dependencyManifestGlobs, policy.excludeGlobs)) continue;

    let currentPackage: string | null = null;
    for (const rawLine of file.patch.split('\n')) {
      if (rawLine.startsWith('+++') || rawLine.startsWith('---') || rawLine.startsWith('@@')) continue;
      const changed = rawLine.startsWith('+') || rawLine.startsWith('-');
      const content = changed ? rawLine.slice(1) : rawLine;

      const header = MANIFEST_OBJECT_HEADER_RE.exec(content);
      if (header?.[1]) {
        const normalized = normalizeDependencyName(header[1]);
        currentPackage =
          normalized && matchesGlobPatterns(normalized, policy.uiDependencyPatterns) ? normalized : null;
        if (changed && currentPackage) names.add(currentPackage);
        continue;
      }

      if (!changed) continue;

      const keyMatch = MANIFEST_KEY_RE.exec(content);
      const directName = keyMatch?.[1] ? normalizeDependencyName(keyMatch[1]) : null;
      if (directName && matchesGlobPatterns(directName, policy.uiDependencyPatterns)) {
        names.add(directName);
      } else if (currentPackage) {
        names.add(currentPackage);
      }
    }
  }
  return [...names].sort();
};

/** Extracts a Markdown `## ...` section body starting from `headingRe`. */
export const extractMarkdownSection = (body: string, headingRe: RegExp): string | null => {
  const match = headingRe.exec(body);
  if (!match || match.index === undefined) return null;

  const rest = body.slice(match.index + match[0].length);
  const nextHeading = /\n##\s+/.exec(rest);
  return nextHeading ? rest.slice(0, nextHeading.index) : rest;
};

/** Resolves configured or inferred UI surfaces impacted by `matchedUiFiles`. */
export const resolveAffectedSurfaces = (
  matchedUiFiles: readonly string[],
  policy: ResolvedGovernanceConfig['prPolicy']['visualEvidence'],
): readonly VisualEvidenceSurfaceConfig[] => {
  if (policy.surfaces.length > 0) {
    const sharedTouched =
      policy.sharedUiGlobs.length > 0 &&
      matchedUiFiles.some((p) => matchesGlobPatterns(p, policy.sharedUiGlobs, policy.excludeGlobs));
    if (sharedTouched) return policy.surfaces;

    return policy.surfaces.filter((surface) =>
      matchedUiFiles.some((p) => matchesGlobPatterns(p, surface.globs, policy.excludeGlobs)),
    );
  }

  const inferred = new Set<string>();
  for (const filePath of matchedUiFiles) {
    const m = AUTO_SURFACE_RE.exec(filePath);
    if (m?.[1] && m[1].toLowerCase() !== 'shared') inferred.add(m[1]);
  }
  if (inferred.size < 2) return [];

  return [...inferred].map((id) => ({ id, label: id, globs: [] }));
};

/** Returns true if a surface identifier, label, or endpoint appears in the visual section. */
export const surfaceMentionedInSection = (section: string, surface: VisualEvidenceSurfaceConfig): boolean => {
  const lower = section.toLowerCase();
  const tokens = [surface.id, surface.label, surface.endpoint]
    .filter((v): v is string => Boolean(v && v.trim().length > 1))
    .map((v) => v.trim().toLowerCase());

  return tokens.some((token) => lower.includes(token));
};

/** Merges directly matched and transitively impacted surfaces, deduplicated by `id`. */
export const mergeAffectedSurfaces = (
  directSurfaces: readonly VisualEvidenceSurfaceConfig[],
  transitiveSurfaces: readonly VisualEvidenceSurfaceConfig[],
): readonly VisualEvidenceSurfaceConfig[] => {
  const byId = new Map<string, VisualEvidenceSurfaceConfig>();
  for (const surface of [...directSurfaces, ...transitiveSurfaces]) {
    if (!byId.has(surface.id)) byId.set(surface.id, surface);
  }
  return [...byId.values()];
};

/** Returns true if Operational Readiness Checklist marks `[x] UI Surface` as checked. */
export const hasCheckedUiSurfaceChecklistItem = (body: string): boolean =>
  /^\s*-\s*\[x\]\s+(?:\*\*)?UI\s+Surface\b/mi.test(body);

/** Returns true if PR body provides `0.00%` pixel-diff proof. */
export const hasZeroPercentPixelDiffProof = (body: string): boolean =>
  /(?:^|[^\d.])0\.00%/.test(body);

/** Returns true if a per-surface `No visual change (<surface>): <reason>` exemption is declared. */
export const surfaceExemptInBody = (body: string, surface: VisualEvidenceSurfaceConfig): boolean => {
  const tokens = [surface.id, surface.label, surface.endpoint].filter(
    (v): v is string => Boolean(v && v.trim().length > 1),
  );
  return tokens.some((token) => {
    const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`No visual change\\s*\\(${escaped}\\)\\s*:\\s*\\S+`, 'i').test(body);
  });
};
