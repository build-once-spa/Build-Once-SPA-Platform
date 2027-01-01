/** Stable copy keys for built-in sanctioned agent router targets. */
export const TARGET_LABEL_KEY = Object.freeze({
  OLLAMA_LOCAL_CODER: 'ollama-local-coder',
  FREEBUFF_CLI: 'freebuff-cli',
  GEMINI_CLI_FREE: 'gemini-cli-free',
  OPENCODE_ZEN_FREE: 'opencode-zen-free',
  GITHUB_COPILOT_FREE: 'github-copilot-free',
  ANTIGRAVITY_GEMINI_POOL: 'antigravity-gemini-pool',
  ANTIGRAVITY_THIRD_PARTY_POOL: 'antigravity-third-party-pool',
  CLAUDE_CODE_SUBSCRIPTION: 'claude-code-subscription',
  CODEX_CLI_SUBSCRIPTION: 'codex-cli-subscription',
  CURSOR_AGENT_POOL: 'cursor-agent-pool',
  BYOK_OPEN_ROUTED_PAYG: 'byok-open-routed-payg',
} as const);

/** Union of all built-in agent target label keys. */
export type TargetLabelKey = (typeof TARGET_LABEL_KEY)[keyof typeof TARGET_LABEL_KEY];

const TARGET_LABEL_KEY_SET = new Set<string>(Object.values(TARGET_LABEL_KEY));

/** Type guard for `TargetLabelKey`. */
export const isTargetLabelKey = (value: unknown): value is TargetLabelKey => {
  return typeof value === 'string' && TARGET_LABEL_KEY_SET.has(value);
};

/** Default English labels for built-in sanctioned agent router targets. */
export const DEFAULT_TARGET_LABELS: Readonly<Record<TargetLabelKey, string>> = Object.freeze({
  [TARGET_LABEL_KEY.OLLAMA_LOCAL_CODER]: 'Ollama Local Coder (Aider / OpenCode)',
  [TARGET_LABEL_KEY.FREEBUFF_CLI]: 'Freebuff CLI (Hosted Free)',
  [TARGET_LABEL_KEY.GEMINI_CLI_FREE]: 'Gemini CLI (Hosted Free Tier)',
  [TARGET_LABEL_KEY.OPENCODE_ZEN_FREE]: 'OpenCode + Zen / OpenRouter :free',
  [TARGET_LABEL_KEY.GITHUB_COPILOT_FREE]: 'GitHub Copilot Free',
  [TARGET_LABEL_KEY.ANTIGRAVITY_GEMINI_POOL]: 'Antigravity Gemini Subscription Pool',
  [TARGET_LABEL_KEY.ANTIGRAVITY_THIRD_PARTY_POOL]: 'Antigravity Partner Subscription Pool',
  [TARGET_LABEL_KEY.CLAUDE_CODE_SUBSCRIPTION]: 'Claude Code CLI (Subscription / API)',
  [TARGET_LABEL_KEY.CODEX_CLI_SUBSCRIPTION]: 'OpenAI Codex CLI (Subscription / API)',
  [TARGET_LABEL_KEY.CURSOR_AGENT_POOL]: 'Cursor Agent CLI / IDE Pool',
  [TARGET_LABEL_KEY.BYOK_OPEN_ROUTED_PAYG]: 'OpenCode / Aider BYOK Open-Routed PAYG',
});

/** Optional translator callback for localizing target labels. */
export type TargetLabelTranslator = (key: TargetLabelKey) => string | undefined;

/** Resolves a target label via an optional translator, falling back to `DEFAULT_TARGET_LABELS`. */
export const resolveTargetLabel = (key: TargetLabelKey, t?: TargetLabelTranslator): string => {
  return t?.(key) ?? DEFAULT_TARGET_LABELS[key];
};
