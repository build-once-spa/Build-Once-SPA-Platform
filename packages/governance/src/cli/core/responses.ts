import { CLI_RESPONSE_TYPE } from '@build-once-spa/contracts/cli';
import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import type { GovernanceCliResponse } from './types.ts';

/** Canonical CLI failure envelope error titles. */
export const CLI_ERROR_TYPE = /*#__PURE__*/ Object.freeze({
  MISSING_REQUIRED_FLAG: 'Missing Required Flag',
} as const);

export const GOVERNANCE_CLI_USAGE = `build-once-gov <command> [options]

Commands:
  init               [--root <dir>] [--brownfield] [--force] [--dry-run] [--json]
  lint               [--root <dir>] [--config <path>] [--no-frameworks]
  format             [--check | --write] [--root <dir>] [--config <path>] [paths...]
  check-bundles      [--root <dir>] [--dist <dir>] [--entry <path>] [--manifest <path>] [--max-eager-gzip-kb <n>] [--forbid-eager <a,b>] [--require-preload <a,b>] [--mode <off|warn|error>] [--json] [--compact]
  check-deps         [--root <dir>] [--config <path>] [--packages-dir <dir>] [--scope <@scope/>] [--warn-depth <n>] [--max-depth <n>] [--mode <off|warn|error>] [--exclude <a,b>] [--json] [--markdown]
  coverage-gate      [--root <dir>] [--config <path>] [--tests <globs>] [--coverage <lcov|jacoco|cobertura>:<path>] [--min-lines 80] [--min-branches 75] [--min-funcs 80] [--include <globs>] [--exclude <globs>]
  rfc-rules          <list|resolve|diff|validate|migration-map> [--root <dir>] [--config <path>] [--rfc-source <path|url>] [--rfc-repo <owner/repo>] [--ref <tag>] [--id <ruleId>] [--from <ref|path>] [--to <ref|path>] [--check-references] [--fail-on-references] [--format json|markdown]
  rfc-score          [--root <dir>] [--config <path>] [--rfc-source <path|url>] [--rfc-repo <owner/repo>] [--ref <tag>] [--base <gitRef>] [--all] [--language <lang>] [--runtime <rt>] [--typing-strictness <0..1|alias>] [--sarif <paths>] [--sarif-in <paths>] [--coverage <lcov|jacoco|cobertura>:<path>] [--linter <go-vet|ruff|spotbugs>:<path>] [--fail-under 85] [--warn-under 95] [--warn-only] [--allow-floating-ref] [--strict-remote] [--ai-advisory] [--format json|markdown] [--markdown-out <file>] [--sarif-out <file>]
  waivers            <list|audit> [--root <dir>] [--waivers <path>] [--max-days 90] [--format json|markdown] [--compact]
  check-quality      [--root <dir>] [--config <path>]
  check-doc-budget   [--root <dir>] [--config <path>] [--max-words 2500]
  repo               <sync|check> [--root <dir>] [--config <path>] [--dry-run]
  verify             [--root <dir>] [--name <str>] [--no-clean-tree] [--no-lockfile-parity] [--compact]
  gate               <pre-push|pre-submit> [--root <dir>] [--ref <branch>] [--title <str>] [--body <str>] [--body-file <path>] [--base <gitRef>] [--labels <a,b>] [--compact]
  workspace          sync [--check | --apply] [--root <dir>] [--compact]
  run-parallel       <targets...> [--tasks <a,b>] [--cwd <dir>] [--concurrency <n>] [--settle|--fail-fast] [--stream] [--verbose] [--compact] [--json]
  check-changeset    [--provider github-pr|gitlab-mr|local-git] [--project <group/repo> --mr <iid> --gitlab-url <url>] [--repo <owner/repo> --pr <num>] [--base <gitRef>] [--title <str>] [--body <str>] [--body-file <path>] [--labels <a,b>] [--no-ticket-required]
  impact             [--root <dir>] [--config <path>] [--base <gitRef>] [--head <gitRef>] [--files <a,b>] [--run-regressions] [--json]
  check-ci-completeness --repo <owner/repo> --pr <num> [--sha <sha>] [--expected <a,b>] [--wait] [--timeout-sec <n>]
  watch-ci           (--repos <owner/repo,...> | --repo <owner/repo> [--pr <num>]) [--expected <a,b>] [--timeout-sec <n>] [--initial-interval-sec <n>] [--max-interval-sec <n>] [--log-tail-lines <n>] [--fail-fast|--no-fail-fast] [--notify] [--json]
  check-stale-base   [--root <dir>] [--config <path>] [--base <gitRef>] [--head <gitRef>] [--max-commits-behind <n>] [--max-age-hours <n>]
  check-pr           (deprecated alias for check-changeset; sunset 0.2.0) [--root <dir>] [--config <path>] [--title <str>] [--body <str>] [--body-file <path>] [--author <login>] [--head-branch <name>] [--labels <a,b>] [--repo <owner/repo> --pr <num>] [--no-ticket-required]
  render-checklist   [--root <dir>] [--config <path>] [--files <a,b>] [--base <gitRef>] [--labels <a,b>] [--format markdown|json]
  sync-preview       (--repo <owner/repo> --pr <num> | --project <group/repo> --mr <iid>) --preview-url <url> --sha <sha> [--manifest-url <url>] [--subpaths <csv>] [--retention-days <n>] [--retention-mechanism <str>] [--verified|--failed] [--no-update-body] [--dry-run]
  sync-parent-issue  (--repo <owner/repo> --issue <num> | --repos <o/r,...> [--reconcile-boards] | --project-ids <PVT_...> | --work-item <PROJ-123>) [--jira-url <url>] [--root <dir>] [--config <path>] [--dry-run]
  reconcile-ticket-status [--project-ids <PVT_...>] [--owners <login,...>] [--root <dir>] [--config <path>] [--format json|markdown] [--dry-run]
  reconcile-priority-score [--project-ids <PVT_...>] [--owners <login,...>] [--root <dir>] [--config <path>] [--format json|markdown] [--dry-run]
  board-upsert       --project-ids <PVT_...> [--owners <a,b>] [--repos <o/r,...>] [--exclude-repos <o/r,...>] [--include-archived] [--states OPEN|OPEN,CLOSED] [--since <iso>] [--initial-status Backlog] [--no-initial-status] [--format json|markdown] [--dry-run]
  ticket-create-validate (--input <json> | --repo <o/r> --title <str> --body <str> --labels <a,b>) [--floor all|standard|minimal|off] [--project-ids <PVT_...>] [--touched-repos <o/r,...>] [--project-override <PVT_...>] [--status Backlog] [--priority P1] [--track <str>] [--effort <str>] [--roi <n>] [--effort-points <n>] [--priority-score <n>] [--soft-cap-mode off|warn|enforce] [--story-max-points <n>] [--story-max-repos <n>] [--epic-max-points <n>] [--epic-max-repos <n>] [--allow-unmapped] [--allow-assignees]
  audit-publish-safety [--root <dir>] [--config <path>] [--strict] [--forbidden-terms <a,b>] [--allowlist <files>] [--format json|markdown]
  audit-literals     [--root <dir>] [--repo <path|name=path> ...] [--repos <a,b>] [--classes <csv>] [--top <n>] [--format json|markdown] [--markdown-out <file>] [--json]
  audit-mechanical   [--root <dir>] [--config <path>] [--rfc-source <path|url>] [--format json|markdown]
  audit-rules        [--root <dir>] [--manifest <path>] [--waivers <path>] [--max-active-rules 125] [--max-total-rubric-words 5500] [--max-single-rubric-words 120] [--max-manifest-bytes 160000] [--max-updates-since-last-audit 5] [--no-require-all-examples-ref] [--fail-on-trigger] [--json] [--format json|markdown] [--proposal-out <path>] [--markdown-out <path>]
  audit-ticket-drift --repos <owner/repo,...> [--root <dir>] [--config <path>] [--lookback-days 7] [--format json|markdown]
  audit-repo-hygiene --repos <owner/repo,...> [--root <dir>] [--config <path>] [--format json|markdown]
  ticket-delivery    --event <pr-opened|pr-merged|verification-failed|fix-pr-opened|live-verified> (--repo <owner/repo> (--issues <1,2> | --from-commit <sha> | --pending-prod) | --work-items <PROJ-123,...>) [--resolve-closing-prs] [--tracker github|jira] [--jira-url <url>] [--tier agentic|dev|qa] [--stage pre-prod|post-prod] [--floor agentic|dev|qa|all] [--verifier <actor>] [--text <str>] [--sha <sha>] [--run-url <url>] [--live-url <url>] [--package <spec>] [--reason <text>] [--dry-run]
  setup-app-secrets  --app-id <id> [--pem <file>] [--orgs <a,b>] [--repos <o/r,...>] [--visibility all|private|selected] [--vault] [--cleanup-pem] [--dry-run]
  context <init|sync|check|handoff|rule resolve <ID>> [--root <dir>] [--config <path>] [--dry-run] [--report] [--json] [--force] [--notes <file>]
  metrics            <capture [--root <path>] [--repo <path> ...] [--cmd "<script>"] [--dist-dir <path>] [--pack] [--json [<out.json>]] [--md [<out.md>]] | diff --before <before.json> --after <after.json> [--json [<out.json>]] [--md [<out.md>]]>
  anti-metrics-guardrails --input <path.json> [--format json|markdown] [--json <out.json>] [--md <out.md>] [--min-periods <n>] [--disabled]
  soph-attribution   --input <path.json> [--format json|markdown|csv] [--json <out.json>] [--md <out.md>] [--csv <out.csv>] [--fail-on-regression] [--disabled]
  topo-analyze       [--root <dir>] [--scope <dir>]
  layer-classify     [--root <dir>]
  arch-gate          [--root <dir>]
  ratchet            [--root <dir>]
  changed-type-gate  [--root <dir>]
  mcp                [--task-class <read-only-audit|docs-only|code-and-unit-test|ui-surface|cloud-iam-or-ci|release-or-incident>] [--describe] [--compact]

Global output flag:  --compact (1-line pass / delta-only failure output on lint, rfc-score, check-changeset, check-pr, check-quality, coverage-gate)`;

/** Creates a standard success envelope for CLI controllers. */
export const createGovSuccess = <T>(
  message: string,
  data: T,
  statusCode: number = HTTP_STATUS.OK,
  rawText?: string,
): GovernanceCliResponse<T> => {
  return {
    statusCode,
    ok: true,
    ...(rawText === undefined ? {} : { rawText }),
    body: {
      code: statusCode,
      type: CLI_RESPONSE_TYPE.OK,
      message,
      data,
    },
  };
};

const formatCauseDetail = (cause: unknown): string | undefined => {
  if (cause === undefined || cause === null) return undefined;
  if (cause instanceof Error) {
    const nested = cause.cause !== undefined ? formatCauseDetail(cause.cause) : undefined;
    return nested ? `${cause.message} (cause: ${nested})` : cause.message;
  }
  return String(cause);
};

/** Creates a standard failure envelope for CLI controllers. */
export const createGovFailure = <T = undefined>(
  type: string,
  message: string,
  statusCode: number = HTTP_STATUS.BAD_REQUEST,
  data?: T,
  rawText?: string,
  cause?: unknown,
): GovernanceCliResponse<T> => {
  const causeDetail = formatCauseDetail(cause);
  return {
    statusCode,
    ok: false,
    ...(rawText === undefined ? {} : { rawText }),
    body: {
      code: statusCode,
      type,
      message,
      ...(causeDetail === undefined ? {} : { cause: causeDetail }),
      ...(data === undefined ? {} : { data }),
    },
  };
};
