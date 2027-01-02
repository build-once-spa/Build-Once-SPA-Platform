import { HANDOFF_TOOL_SPECS } from '../handoff/toolSpecs.ts';

/** Closed-world 5-harness identifiers supported for subagent adapter generation. */
export const SUBAGENT_HARNESS_ID = /*#__PURE__*/ Object.freeze({
  AGY: 'agy',
  OPENCODE: 'opencode',
  CLAUDE: 'claude',
  CODEX: 'codex',
  COPILOT: 'copilot',
} as const);

/** Canonical 5-harness identifiers supported for subagent adapter generation. */
export type SubagentHarnessId = (typeof SUBAGENT_HARNESS_ID)[keyof typeof SUBAGENT_HARNESS_ID];

const SUBAGENT_HARNESS_ID_VALUES: ReadonlySet<string> = new Set(Object.values(SUBAGENT_HARNESS_ID));

/** Runtime type guard for `SubagentHarnessId`. */
export const isSubagentHarnessId = (value: unknown): value is SubagentHarnessId =>
  typeof value === 'string' && SUBAGENT_HARNESS_ID_VALUES.has(value);

/** Canonical 5-harness adapter identifiers for subagent generation. */
export const SUBAGENT_HARNESS_IDS: readonly SubagentHarnessId[] = Object.freeze([
  SUBAGENT_HARNESS_ID.AGY,
  HANDOFF_TOOL_SPECS.opencode.alias,
  SUBAGENT_HARNESS_ID.CLAUDE,
  SUBAGENT_HARNESS_ID.CODEX,
  SUBAGENT_HARNESS_ID.COPILOT,
]);

const HARNESS_ALIAS_MAP: Readonly<Record<string, SubagentHarnessId>> = /*#__PURE__*/ Object.freeze({
  agy: SUBAGENT_HARNESS_ID.AGY,
  antigravity: SUBAGENT_HARNESS_ID.AGY,
  [HANDOFF_TOOL_SPECS.opencode.alias]: SUBAGENT_HARNESS_ID.OPENCODE,
  claude: SUBAGENT_HARNESS_ID.CLAUDE,
  'claude-code': SUBAGENT_HARNESS_ID.CLAUDE,
  codex: SUBAGENT_HARNESS_ID.CODEX,
  copilot: SUBAGENT_HARNESS_ID.COPILOT,
  'github-copilot': SUBAGENT_HARNESS_ID.COPILOT,
});

/** Normalizes harness aliases (e.g. `antigravity` -> `agy`, `claude-code` -> `claude`). */
export const normalizeSubagentHarnessId = (raw: string): SubagentHarnessId | null =>
  HARNESS_ALIAS_MAP[raw.trim().toLowerCase()] ?? null;
