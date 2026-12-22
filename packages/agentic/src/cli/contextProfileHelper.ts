import {
  renderContextBody,
  renderForKind,
  type ContextSources,
  type RfcPin,
} from '../context/index.ts';
import {
  CANONICAL_TASK_CLASSES,
  evaluateAllContextProfiles,
  evaluateContextProfile,
  formatContextProfilesReport,
  isAgenticTaskClass,
  type EvaluatedContextProfile,
} from '../profiles/index.ts';

/** Evaluates requested `--profile <taskClass|all>` (or all six profiles when `--report` is set). */
export function resolveProfileReports(
  sources: ContextSources,
  l0Bytes: number,
  profileFlag: string | undefined,
):
  | { readonly ok: true; readonly profiles: readonly EvaluatedContextProfile[]; readonly text: string }
  | { readonly ok: false; readonly error: string } {
  if (!profileFlag || profileFlag === 'all') {
    const profiles = evaluateAllContextProfiles(sources, l0Bytes);
    return { ok: true, profiles, text: formatContextProfilesReport(profiles) };
  }

  if (!isAgenticTaskClass(profileFlag)) {
    return {
      ok: false,
      error: `Invalid --profile "${profileFlag}". Expected "all" or one of: ${CANONICAL_TASK_CLASSES.join(', ')}.`,
    };
  }

  const profile = evaluateContextProfile(profileFlag, sources, l0Bytes);
  return { ok: true, profiles: [profile], text: formatContextProfilesReport([profile]) };
}

/** Computes always-loaded L0 byte length for focused profile evaluation. */
export function measureL0Bytes(sources: ContextSources, pin: RfcPin): number {
  return Buffer.byteLength(renderForKind('agents-md', renderContextBody(sources, pin)), 'utf8');
}
