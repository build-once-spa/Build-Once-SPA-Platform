import type { HandoffToolAlias, HandoffToolDescriptor } from './types/multiTool.ts';

/** Closed-world severity levels for a handoff ledger check finding. */
export const HANDOFF_CHECK_SEVERITY = /*#__PURE__*/ Object.freeze({
  ERROR: 'error',
  WARN: 'warn',
} as const);

/** Severity level for a handoff ledger check finding. */
export type HandoffCheckSeverity = (typeof HANDOFF_CHECK_SEVERITY)[keyof typeof HANDOFF_CHECK_SEVERITY];

/** Canonical multi-tool aliases accepted by `build-once-agentic handoff --to <tool>`. */
export const HANDOFF_TOOL_ALIASES: readonly HandoffToolAlias[] = [
  'agy',
  'claude-code',
  'codex',
  'gemini-cli',
  'cursor',
  'copilot',
  'freebuff',
  'opencode',
  'aider',
] as const;

/** Canonical tool descriptors mapping CLI aliases to router targets and workspace adapter files. */
export const HANDOFF_TOOL_SPECS = {
  agy: {
    alias: 'agy',
    targetId: 'antigravity-gemini-pool',
    displayName: 'Antigravity',
    adapterFile: 'GEMINI.md',
    launchHint: 'agy',
  },
  'claude-code': {
    alias: 'claude-code',
    targetId: 'claude-code-subscription',
    displayName: 'Claude Code',
    adapterFile: 'CLAUDE.md',
    launchHint: 'claude',
  },
  codex: {
    alias: 'codex',
    targetId: 'codex-cli-subscription',
    displayName: 'OpenAI Codex CLI',
    adapterFile: 'AGENTS.md',
    launchHint: 'codex',
  },
  'gemini-cli': {
    alias: 'gemini-cli',
    targetId: 'gemini-cli-free',
    displayName: 'Gemini CLI',
    adapterFile: 'GEMINI.md',
    launchHint: 'gemini',
  },
  cursor: {
    alias: 'cursor',
    targetId: 'cursor-agent-pool',
    displayName: 'Cursor Agent',
    adapterFile: '.cursor/rules/core.mdc',
    launchHint: 'cursor-agent',
  },
  copilot: {
    alias: 'copilot',
    targetId: 'github-copilot-free',
    displayName: 'GitHub Copilot',
    adapterFile: '.github/copilot-instructions.md',
    launchHint: 'gh copilot',
  },
  freebuff: {
    alias: 'freebuff',
    targetId: 'freebuff-cli',
    displayName: 'Freebuff CLI',
    adapterFile: 'AGENTS.md',
    launchHint: 'freebuff',
  },
  opencode: {
    alias: 'opencode',
    targetId: 'opencode-zen-free',
    displayName: 'OpenCode',
    adapterFile: 'AGENTS.md',
    launchHint: 'opencode',
  },
  aider: {
    alias: 'aider',
    targetId: 'ollama-local-coder',
    displayName: 'Aider + Ollama (Local)',
    adapterFile: 'AGENTS.md',
    launchHint: 'aider --model ollama_chat/qwen2.5-coder:32b',
  },
} as const satisfies Readonly<Record<HandoffToolAlias, HandoffToolDescriptor>>;

/** Type guard checking whether a CLI string is a supported destination tool alias. */
export const isHandoffToolAlias = (value: string): value is HandoffToolAlias => {
  return HANDOFF_TOOL_ALIASES.some((alias) => alias === value);
};
