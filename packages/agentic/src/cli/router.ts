import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { loadGovernanceConfig } from '@build-once-spa/governance/config';
import { handleAgenticAuditTooling } from './handlers/auditAgentToolingController.ts';
import { handleAgenticBenchmark } from './handlers/benchmarkController.ts';
import { handleAgenticBudget } from './handlers/budgetController.ts';
import { handleAgenticConfig } from './handlers/configController.ts';
import { handleAgenticDelegate } from './handlers/delegateController.ts';
import { handleAgenticEval } from './handlers/evalController.ts';
import { handleAgenticContext } from './contextController.ts';
import { handleAgenticHandoff } from './handoffController.ts';
import { handleAgenticHooks } from './handlers/hooksController.ts';
import { handleAgenticMetrics } from './handlers/metricsController.ts';
import { handleAgenticSkills } from './handlers/skillsController.ts';
import { handleAgenticSemanticReview } from './handlers/semanticReviewController.ts';
import { handleAgenticSubagents } from './handlers/subagentsController.ts';
import { handleAgenticWorklogCheck } from './handlers/worklogCheckController.ts';
import { handleAgenticObserve } from './observeController.ts';
import { handleAgenticRoute } from './routeController.ts';
import { handleAgenticToolFloor } from './toolFloorController.ts';
import { handleAgenticWatchChecks } from './watchChecksController.ts';
import { CLI_RESPONSE_TYPES } from './contextControllerHelpers.ts';
import type {
  AgenticCliEvent,
  AgenticCliFlags,
  AgenticCliResponse,
  AgenticCliServices,
} from './types.ts';

/** Canonical usage banner printed by `build-once-agentic help`. */
export const AGENTIC_CLI_USAGE = [
  'Usage: build-once-agentic <command> [flags]',
  '',
  'Commands:',
  '  context <init|sync|check|install|handoff|render-profile|bundle|compose|check-duplicates|check-coverage|check-hooks|mine-signals|rule resolve <ID>> [--root <dir>] [--config <path>] [--dry-run] [--report] [--skills] [--profile <cls|all>] [--kind <adapter>] [--out <file>] [--manifest <file>] [--compact] [--verbose] [--json] [--force] [--notes <file>] [--check <file> --require all|merge-queue|provenance] [--template] [--input <file>] [--signals <a,b>]',
  '  config <adapters|mine|get|set|ensure-verbosity> [--harness <id|all>] [--key <k>] [--value <v>] [--target <low|medium|high>] [--actor <agent|user>] [--user-interactive] [--home <dir>] [--config-path <file>] [--dry-run] [--compact] [--json]',
  '  skills <list|doctor|sync|bootstrap|expose|mine> [--from <dirs>] [--store-dir <dir>] [--registry <url>] [--harnesses <id|all>] [--target-dir <dir>] [--scope <user|project>] [--mode <copy|symlink>] [--skills <a,b>] [--install-defaults] [--prune] [--strict] [--home <dir>] [--agy-dir <dir>] [--opencode-dir <dir>] [--overlay-skills-dir <dir>] [--min-occurrences <n>] [--format json|markdown] [--out <file>] [--dry-run] [--check] [--compact] [--json]',
  '  subagents <sync|check> [--root <dir>] [--config <path>] [--dry-run] [--strict-skills] [--compact] [--json]',
  '  delegate --subagent <id> --objective <text> [--harness <agy|opencode|claude|codex|copilot>] [--root <dir>] [--config <path>] [--depth <n>] [--parent-session <id>] [--changed-paths <a,b>] [--checks <a,b>] [--constraints <a,b>] [--tools <a,b>] [--zone1-requested] [--model <id>] [--ledger <path>] [--dry-run] [--compact] [--json]',
  '  handoff <check|checkpoint|--to <tool>> [--file <path>] [--repos <a,b>] [--prs <a,b>] [--summary <text>] [--max-lag-minutes <n>] [--strict] [--no-pdf] [--to <agy|claude-code|codex|gemini-cli|cursor|copilot|freebuff|opencode|aider>] [--model <id>] [--task-class <cls>] [--role <tier>] [--data <public-oss|private-repo|restricted-local>] [--out <file>] [--verify-echo <str> --expected-digest <hex>] [--dry-run] [--compact] [--json]',
  '  tool-floor --task-class <cls> [--tools-json <json|file>] [--check-tool <name>] [--render-adapter] [--kill-switch] [--compact] [--json]',
  '  observe <record|summary|pr-summary> [--repo <slug>] [--task-class <cls>] [--tool <id>] [--model <id>] [--cost-class <C0..C3>] [--agy-remaining-pct <0..100>] [--ledger <path>] [--compact] [--json]',
  '  budget <status|check|raise|reset|hook> [--tool <name>] [--tokens <n>] [--usd <n>] [--calls <n>] [--retries <n>] [--spawns <n>] [--add-calls <n>] [--add-usd <n>] [--add-tokens <n>] [--reason <text>] [--json]',
  '  hooks <run|check> [--kind <pre-commit|pre-push|pre-tool|pr-check|stop>] [--tool <name>] [--handoff <path>] [--max-lag-minutes <n>] [--strict] [--json]',
  '  route --role <planner|executor|mechanical> --data <public-oss|private-repo|restricted-local> [--min-freedom <0..1|F0..F3>] [--region <code|offline>] [--pools-json <json|file>] [--policy <file>] [--compact] [--json]',
  '  watch-checks --repo <owner/repo> --pr <N> [--fail-fast] [--compact] [--json]',
  '  audit-agent-tooling [--root <dir>] [--config <path>] [--format json|markdown] [--compact] [--dry-run] [--severity off|warn|enforce]',
  '  eval [load-matrix|compliance|all] [--home <dir>] [--workspace <dir>] [--require-cue-index] [--require-dedupe-core] [--transcript <file>] [--harness <id>] [--model <id>] [--threshold <0..1>] [--registry <file>] [--compact] [--json]',
  '  semantic-review [--list-rubrics] [--input <file>] [--target <ref>] [--rubric <id>] [--rubric-version <ver>] [--max-modules <n>] [--max-diff-chars <n>] [--min-gravity <n>] [--select-only] [--out <file>] [--dry-run] [--compact] [--json]',
  '  worklog-check --file <path> [--text <md>] [--mode strict|adaptive] [--require-checkpoint] [--require-prelude] [--expected-pr <csv>] [--compact] [--json]',
  '  metrics <capture [--root <path>] [--repo <path> ...] [--cmd "<script>"] [--dist-dir <path>] [--pack] [--json [<out.json>]] [--md [<out.md>]] | diff --before <before.json> --after <after.json> [--json [<out.json>]] [--md [<out.md>]]>',
  '  benchmark parity --base-url <url> [--api-style <openai-chat|openai-responses|anthropic-messages>] [--auth-mode <bearer|api-key|none>] [--api-key <key>] [--egress-policy <local-only|hybrid-fallback>] [--model <id>] [--planner-model <id>] [--fim-model <id>] [--suites <a,b>] [--context-tokens <n>] [--timeout-ms <n>] [--format <json|markdown>] [--out <file>] [--json]',
  '  version | --version',
  '  help | --help',
].join('\n');

/** Current `@build-once-spa/agentic` package version string. */
export const AGENTIC_CLI_VERSION = '0.3.0';

/** Parses `--key value` and boolean `--flag` CLI arguments into a flat dictionary. */
export const parseAgenticFlags = (argv: readonly string[]): AgenticCliFlags => {
  const flags: AgenticCliFlags = {};

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token || !token.startsWith('--')) continue;

    const key = token.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith('--')) {
      flags[key] = true;
    } else {
      flags[key] = next;
      i += 1;
    }
  }

  return flags;
};

/** Builds default injectable service implementations for the agentic CLI. */
export const createAgenticServices = (overrides: Partial<AgenticCliServices> = {}): AgenticCliServices => {
  return {
    loadGovernanceConfig,
    ...overrides,
  };
};

type CommandHandler = (event: AgenticCliEvent) => Promise<AgenticCliResponse>;

const staticRes = (rawText: string, message: string, data: Record<string, string>): CommandHandler =>
  async () => ({
    statusCode: HTTP_STATUS.OK,
    ok: true,
    rawText,
    body: {
      code: HTTP_STATUS.OK,
      type: CLI_RESPONSE_TYPES.OK,
      message,
      data,
    },
  });

const COMMAND_HANDLERS: Readonly<Record<string, CommandHandler>> = {
  help: staticRes(AGENTIC_CLI_USAGE, 'Usage', { usage: AGENTIC_CLI_USAGE }),
  '--help': staticRes(AGENTIC_CLI_USAGE, 'Usage', { usage: AGENTIC_CLI_USAGE }),
  version: staticRes(AGENTIC_CLI_VERSION, 'Version', { version: AGENTIC_CLI_VERSION }),
  '--version': staticRes(AGENTIC_CLI_VERSION, 'Version', { version: AGENTIC_CLI_VERSION }),
  budget: handleAgenticBudget,
  config: handleAgenticConfig,
  context: (event) => handleAgenticContext(event),
  handoff: handleAgenticHandoff,
  hooks: handleAgenticHooks,
  skills: handleAgenticSkills,
  subagents: handleAgenticSubagents,
  delegate: handleAgenticDelegate,
  'tool-floor': handleAgenticToolFloor,
  observe: handleAgenticObserve,
  route: handleAgenticRoute,
  'watch-checks': handleAgenticWatchChecks,
  'audit-agent-tooling': handleAgenticAuditTooling,
  eval: handleAgenticEval,
  'semantic-review': handleAgenticSemanticReview,
  metrics: handleAgenticMetrics,
  benchmark: handleAgenticBenchmark,
  'worklog-check': handleAgenticWorklogCheck,
};

/** Dispatches a `build-once-agentic` CLI invocation and returns a structured response. */
export const dispatchAgenticCli = async (
  argv: readonly string[],
  options: { cwd?: string; serviceOverrides?: Partial<AgenticCliServices> } = {},
): Promise<AgenticCliResponse> => {
  const command = argv[0] ?? 'help';
  const handler = COMMAND_HANDLERS[command];

  if (!handler) {
    return {
      statusCode: HTTP_STATUS.NOT_FOUND,
      ok: false,
      exitCode: 2,
      body: {
        code: HTTP_STATUS.NOT_FOUND,
        type: 'UNKNOWN_COMMAND',
        message: `Unknown command "${command}". Run "build-once-agentic help" for usage.`,
      },
    };
  }

  const rest = argv.slice(1);
  const args: string[] = [];
  for (const token of rest) {
    if (token.startsWith('--')) break;
    args.push(token);
  }

  return handler({
    command,
    args,
    rawArgs: rest,
    flags: parseAgenticFlags(rest.slice(args.length)),
    cwd: options.cwd ?? process.cwd(),
    services: createAgenticServices(options.serviceOverrides),
  });
};
