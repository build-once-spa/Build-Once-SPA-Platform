import type { HarnessLoadContract } from './types.ts';

/** Verified cross-harness adapter load paths, precedence order, and workspace-only dispositions. */
export const DEFAULT_HARNESS_LOAD_MATRIX: readonly HarnessLoadContract[] = [
  {
    harness: 'opencode',
    disposition: 'global-and-workspace',
    globalPath: '.config/opencode/AGENTS.md',
    workspacePaths: ['AGENTS.md', 'opencode.json'],
    loadOrder: ['~/.config/opencode/AGENTS.md', '<workspace>/AGENTS.md'],
    singleLoadNotes: 'Remove legacy workspace opencode.json instructions bridge after global install is verified.',
    introspectionHint: 'opencode debug config',
  },
  {
    harness: 'codex',
    disposition: 'global-and-workspace',
    globalPath: '.codex/AGENTS.md',
    workspacePaths: ['AGENTS.md'],
    loadOrder: ['~/.codex/AGENTS.md', '<workspace>/AGENTS.md'],
    singleLoadNotes: 'Codex reads global ~/.codex/AGENTS.md then repository AGENTS.md.',
  },
  {
    harness: 'gemini',
    disposition: 'global-and-workspace',
    globalPath: '.gemini/GEMINI.md',
    workspacePaths: ['GEMINI.md'],
    loadOrder: ['~/.gemini/GEMINI.md', '<workspace>/GEMINI.md'],
    singleLoadNotes: 'Gemini CLI and Antigravity load ~/.gemini/GEMINI.md plus workspace GEMINI.md.',
  },
  {
    harness: 'claude',
    disposition: 'global-and-workspace',
    globalPath: '.claude/CLAUDE.md',
    optionalDir: '.claude',
    workspacePaths: ['CLAUDE.md'],
    loadOrder: ['~/.claude/CLAUDE.md (when ~/.claude exists)', '<workspace>/CLAUDE.md'],
    singleLoadNotes: 'Install skips ~/.claude/CLAUDE.md cleanly when ~/.claude is absent.',
  },
  {
    harness: 'cursor',
    disposition: 'workspace-only',
    workspacePaths: ['.cursor/rules/core.mdc'],
    loadOrder: ['<workspace>/.cursor/rules/core.mdc'],
    singleLoadNotes: 'Workspace-only disposition; global rules remain unmanaged outside Cursor UI.',
  },
  {
    harness: 'copilot',
    disposition: 'workspace-only',
    workspacePaths: ['.github/copilot-instructions.md'],
    loadOrder: ['<workspace>/.github/copilot-instructions.md'],
    singleLoadNotes: 'Workspace-only disposition; repository instructions are authoritative.',
  },
];
