import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildToolArgv, GOV_MCP_TOOLS } from '#mcp/govMcpTools.ts';
import { buildGovernanceCommandHandlers } from '../commandHandlers.ts';
import { GOVERNANCE_CLI_USAGE } from '../responses.ts';

const parseDocumentedCommands = (usage: string): Set<string> => {
  const commands = new Set<string>();
  const lines = usage.split('\n');
  let inCommandsSection = false;
  for (const line of lines) {
    if (line.trim() === 'Commands:') {
      inCommandsSection = true;
      continue;
    }
    if (!inCommandsSection) continue;
    if (line.trim() === '') break;
    const match = /^\s{2}([a-z][a-z0-9-]*)\b/.exec(line);
    if (match?.[1]) commands.add(match[1]);
  }
  return commands;
};

describe('CLI commandHandlers <-> usage <-> MCP tools span parity', () => {
  it('documents every non-alias commandHandler in GOVERNANCE_CLI_USAGE and vice versa', () => {
    const handlers = buildGovernanceCommandHandlers(async () => ({
      statusCode: 200,
      ok: true,
      body: {
        code: 200,
        type: 'OK',
        message: 'ok',
        data: null,
      },
    }));
    const handlerKeys = new Set(Object.keys(handlers).filter((k) => k !== 'help' && k !== '--help'));
    const documented = parseDocumentedCommands(GOVERNANCE_CLI_USAGE);

    const undocumented = [...handlerKeys].filter((k) => !documented.has(k));
    const missingHandlers = [...documented].filter((k) => !handlerKeys.has(k));

    assert.deepEqual(undocumented, [], `Undocumented commandHandlers: ${undocumented.join(', ')}`);
    assert.deepEqual(missingHandlers, [], `Documented commands missing handlers: ${missingHandlers.join(', ')}`);
  });

  it('maps every GOV_MCP_TOOLS entry to a registered CLI commandHandler', () => {
    const handlers = buildGovernanceCommandHandlers(async () => ({
      statusCode: 200,
      ok: true,
      body: {
        code: 200,
        type: 'OK',
        message: 'ok',
        data: null,
      },
    }));
    const handlerKeys = new Set(Object.keys(handlers));

    for (const tool of GOV_MCP_TOOLS) {
      const argv = buildToolArgv(tool.name, { event: 'pr-opened', repo: 'o/r' });
      const cmd = argv[0];
      assert.ok(cmd && handlerKeys.has(cmd), `MCP tool "${tool.name}" mapped to unknown CLI command "${cmd}"`);
    }
  });
});
