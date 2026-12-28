import type { OutOfGitCategory, PromptIntent } from './types.ts';

const MUTATING_SHELL_TOKENS = /(?:[>|&;`]|\$\(|>>|\b(?:rm|mv|cp|chmod|chown|touch|mkdir|rmdir|tee|sed\s+-i|git\s+(?:add|commit|push|reset|checkout|merge|rebase)|npm\s+(?:install|publish|uninstall)|write|delete)\b)/i;
const SAFE_SHELL_PREFIX = /^(?:git\s+(?:status|diff|log|show|branch)|ls|cat|head|tail|pwd|echo|rg|grep|find|wc|which|node\s+--test|npm\s+(?:test|run\s+(?:typecheck|lint|quality:check)))\b/i;
const QUESTION_PREFIX_RE = /^(?:is|are|can|could|does|do|did|what|where|when|why|how|which|who|check|verify|inspect|show|list|explain|summarize|read|tell)\b/i;
const EXECUTION_VERB_RE = /\b(?:approve|approved|apply|edit|write|update|fix|implement|create|delete|remove|rename|modify|patch|proceed)\b/i;

const normPath = (p: string): string => p.replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/+$/, '');

/** Classifies user prompt text as a read-only question, execution request, or unknown. */
export const classifyPromptIntent = (promptText?: string): PromptIntent => {
  const trimmed = promptText?.trim() ?? '';
  if (!trimmed) return 'unknown';
  if ((trimmed.endsWith('?') || QUESTION_PREFIX_RE.test(trimmed)) && !EXECUTION_VERB_RE.test(trimmed)) {
    return 'read-only-question';
  }
  return EXECUTION_VERB_RE.test(trimmed) ? 'execution-request' : 'unknown';
};

/** Returns `true` when `targetPath` maps to protected out-of-git state (`HANDOFF.md`, prompts, skills, hooks, config). */
export const isProtectedOutOfGitPath = (targetPath: string): boolean => {
  const p = normPath(targetPath).toLowerCase();
  if (!p) return false;
  return (
    /(?:^|\/)(?:handoff\.md|agents\.md|claude\.md|gemini\.md|copilot-instructions\.md|settings\.json|opencode\.json|\.cursorrules)$/.test(p) ||
    /(?:^|\/)(?:\.ai|\.gemini|\.claude|\.codex|\.opencode|\.cursor\/rules|\.git\/hooks|\.husky|skills|hooks)\//.test(p) ||
    /(?:^|\/)skill\.md$/.test(p) ||
    /(?:memory|context|prompt|adapter)/.test(p) ||
    /\.config\.(?:ts|js|mjs|json)$/.test(p)
  );
};

/** Returns `true` only for clearly read-only shell commands free of redirection or state-changing verbs. */
export const isReadOnlyShellCommand = (command: string): boolean => {
  const trimmed = command.trim();
  if (!trimmed || MUTATING_SHELL_TOKENS.test(trimmed)) return false;
  return SAFE_SHELL_PREFIX.test(trimmed);
};

/** Extracts protected out-of-git surface categories touched by `paths`. */
export const collectOutOfGitCategories = (paths: readonly string[]): readonly OutOfGitCategory[] => {
  const cats = new Set<OutOfGitCategory>();
  for (const raw of paths) {
    const p = normPath(raw).toLowerCase();
    if (/handoff\.md$/.test(p)) cats.add('handoff');
    if (/\.ai\/|memory|context/.test(p)) cats.add('memory-context');

    if (/(?:agents|claude|gemini|copilot-instructions)\.md$|\.cursor|adapter|prompt/.test(p)) cats.add('prompt-adapter');
    if (/skill\.md$|\/skills\/|^skills\//.test(p)) cats.add('skill');

    if (/hooks\/|\.husky\//.test(p)) cats.add('hook');
    if (/settings\.json$|opencode\.json$|\.config\.(?:ts|js|mjs|json)$/.test(p)) cats.add('config');
  }
  return [...cats].sort();
};
