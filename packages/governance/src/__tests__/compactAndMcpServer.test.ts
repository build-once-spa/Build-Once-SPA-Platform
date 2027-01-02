import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  GOV_MCP_TOOLS,
  dispatchGovernanceCli,
  handleGovMcpMessage,
  listGovMcpToolsForTaskClass,
  measureGovMcpSchemaBudget,
} from '../index.ts';

describe('@build-once-spa/governance — --compact mode, stdio MCP server & uniform kill switch', () => {
  it('keeps total MCP tool schema strictly under the 600-token RFC-007 §3.4 floor', () => {
    const fullBudget = measureGovMcpSchemaBudget(GOV_MCP_TOOLS);
    assert.equal(fullBudget.within600TokenFloor, true, `Expected <= 600 tokens, got ${fullBudget.estTokens}`);
    assert.ok(fullBudget.estTokens < 500, `Expected lean schema (<500 tok), got ${fullBudget.estTokens}`);

    const readTools = listGovMcpToolsForTaskClass('read-only-audit');
    assert.deepEqual(readTools.map((t) => t.name), ['rfc_score', 'check_changeset']);

    const releaseTools = listGovMcpToolsForTaskClass('release-or-incident');
    assert.deepEqual(releaseTools.map((t) => t.name), ['rfc_score', 'check_changeset', 'ticket_delivery']);
  });

  it('handles JSON-RPC 2.0 initialize, tools/list, tools/call floor enforcement, and kill-switch', async () => {
    const calls: string[][] = [];
    const dispatch = async (argv: readonly string[]) => {
      calls.push([...argv]);
      return {
        statusCode: 200,
        ok: true,
        rawText: 'PASS rfc-score: 96/100 (MUST=0, SHOULD=1, files=5)',
        body: { code: 200, type: 'OK', message: 'ok' },
      };
    };

    const init = await handleGovMcpMessage(
      { jsonrpc: '2.0', id: 1, method: 'initialize' },
      { taskClass: 'code-and-unit-test', cwd: process.cwd(), dispatch },
    );
    assert.equal(init?.id, 1);
    assert.ok((init?.result as { serverInfo?: { name: string } })?.serverInfo?.name === 'build-once-gov');

    const notif = await handleGovMcpMessage(
      { jsonrpc: '2.0', method: 'notifications/initialized' },
      { taskClass: 'code-and-unit-test', cwd: process.cwd(), dispatch },
    );
    assert.equal(notif, null);

    const denied = await handleGovMcpMessage(
      {
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: { name: 'ticket_delivery', arguments: { event: 'pr-opened', repo: 'o/r' } },
      },
      { taskClass: 'read-only-audit', cwd: process.cwd(), dispatch },
    );
    assert.equal(denied?.error?.code, -32003);

    const ksBlocked = await handleGovMcpMessage(
      {
        jsonrpc: '2.0',
        id: 3,
        method: 'tools/call',
        params: { name: 'ticket_delivery', arguments: { event: 'pr-opened', repo: 'o/r' } },
      },
      {
        taskClass: 'release-or-incident',
        cwd: process.cwd(),
        dispatch,
        resolveEnv: (k) => (k === 'AGENTIC_KILL_SWITCH' ? '1' : undefined),
      },
    );
    assert.equal(ksBlocked?.error?.code, -32009);

    const allowed = await handleGovMcpMessage(
      {
        jsonrpc: '2.0',
        id: 4,
        method: 'tools/call',
        params: { name: 'rfc_score', arguments: { allFiles: true } },
      },
      { taskClass: 'code-and-unit-test', cwd: process.cwd(), dispatch },
    );
    assert.equal(allowed?.error, undefined);
    assert.deepEqual(calls[0], ['rfc-score', '--compact', '--all']);
  });

  it('describes MCP schema via CLI --describe --compact and enforces AGENTIC_KILL_SWITCH=1 across mutating CLI commands', async () => {
    const desc = await dispatchGovernanceCli([
      'mcp',
      '--task-class',
      'code-and-unit-test',
      '--describe',
      '--compact',
    ]);
    assert.equal(desc.ok, true);
    assert.ok(desc.rawText?.includes('MCP build-once-gov taskClass=code-and-unit-test'));
    assert.ok(desc.rawText?.includes('<=600=true'));

    const ksEnv = (k: string) => (k === 'AGENTIC_KILL_SWITCH' ? '1' : undefined);

    const deliv = await dispatchGovernanceCli(
      [
        'ticket-delivery',
        '--event',
        'pr-opened',
        '--repo',
        'o/r',
        '--issues',
        '1',
      ],
      { serviceOverrides: { resolveEnv: ksEnv } },
    );
    assert.equal(deliv.ok, false);
    assert.equal(deliv.statusCode, 409);

    const parentSync = await dispatchGovernanceCli(
      ['sync-parent-issue', '--repo', 'o/r', '--issue', '1'],
      { serviceOverrides: { resolveEnv: ksEnv } },
    );
    assert.equal(parentSync.ok, false);
    assert.equal(parentSync.statusCode, 409);

    const secrets = await dispatchGovernanceCli(
      ['setup-app-secrets', '--app-id', '123', '--orgs', 'o'],
      { serviceOverrides: { resolveEnv: ksEnv } },
    );
    assert.equal(secrets.ok, false);
    assert.equal(secrets.statusCode, 409);
  });

  it('formats --compact as a single line on passing lint and delta-only lines on failing changeset', async () => {
    const lintRes = await dispatchGovernanceCli(['lint', '--compact'], {
      serviceOverrides: {
        runRfcLint: async () => ({
          ok: true,
          filesScanned: 42,
          violations: [],
        }),
      },
    });
    assert.equal(lintRes.ok, true);
    assert.equal(lintRes.rawText, 'PASS lint: 0 violations (42 files)');

    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-compact-fail-'));
    try {
      fs.writeFileSync(
        path.join(dir, 'build-once-spa.config.json'),
        JSON.stringify({ changesetPolicy: { conventionalTitle: { mode: 'error' } } }),
      );
      const csFail = await dispatchGovernanceCli([
        'check-changeset',
        '--root',
        dir,
        '--title',
        'bad title',
        '--body',
        '',
        '--compact',
      ]);
      assert.equal(csFail.ok, false);
      assert.ok(csFail.rawText?.startsWith('FAIL check-changeset:'));
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('returns non-zero process exit status 1 from bin/cli.mjs when a --compact or rawText command fails', () => {
    const cliPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../bin/cli.mjs');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gov-compact-exit-'));
    try {
      fs.writeFileSync(
        path.join(dir, 'build-once-spa.config.json'),
        JSON.stringify({ changesetPolicy: { conventionalTitle: { mode: 'error' } } }),
      );
      const failRun = spawnSync(
        process.execPath,
        [
          cliPath,
          'check-changeset',
          '--root',
          dir,
          '--title',
          'bad title',
          '--body',
          '',
          '--compact',
        ],
        { encoding: 'utf8' },
      );

      assert.equal(failRun.status, 1, `Expected exit 1 on failing --compact command, got ${failRun.status}`);
      assert.ok(failRun.stdout.trim().startsWith('FAIL check-changeset:'), `Unexpected stdout: ${failRun.stdout}`);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }

    const passRun = spawnSync(
      process.execPath,
      [
        cliPath,
        'mcp',
        '--task-class',
        'read-only-audit',
        '--describe',
        '--compact',
      ],
      { encoding: 'utf8' },
    );

    assert.equal(passRun.status, 0, `Expected exit 0 on passing --compact command, got ${passRun.status}`);
    assert.ok(passRun.stdout.includes('MCP build-once-gov'), `Unexpected stdout: ${passRun.stdout}`);
  });
});
