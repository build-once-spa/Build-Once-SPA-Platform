/** Valid Antigravity (`agy`) built-in tool names. */
export const AGY_VALID_TOOLS: ReadonlySet<string> = new Set([
  'read_file',
  'grep_search',
  'find_by_name',
  'list_dir',
  'write_file',
  'edit_file',
  'run_command',
  'search_web',
]);

/** Valid GitHub Copilot custom-agent tool aliases. */
export const COPILOT_VALID_TOOL_ALIASES: ReadonlySet<string> = new Set([
  'read',
  'search',
  'edit',
  'execute',
  'web',
]);

/** Valid Claude Code subagent tool names (note `Agent` is omitted at depth 1). */
export const CLAUDE_VALID_TOOLS: ReadonlySet<string> = new Set([
  'Read',
  'Grep',
  'Glob',
  'Edit',
  'Write',
  'Bash',
  'WebSearch',
  'WebFetch',
]);
