import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  CANONICAL_TASK_CLASSES,
  createFilteredMcpServer,
  dispatchAgenticCli,
  filterMcpToolsForTaskClass,
  type McpToolDescriptor,
} from '../index.ts';

const NOW = new Date('2026-12-22T00:00:00Z');

const SAMPLE_MCP_TOOLS: readonly McpToolDescriptor[] = [
  { name: 'read_file', capability: 'file-read', mutating: false },
  { name: 'gh_issue_view', capability: 'git-read', mutating: false },
  { name: 'write_file', capability: 'source-write', mutating: true },
  { name: 'gh_pr_create', capability: 'zone-2-pr-and-ticket', mutating: true },
  { name: 'origin_rollback', capability: 'origin-rollback', mutating: true },
  { name: 'firebase_deploy_prod', capability: 'cloud-prod-deploy', mutating: true },
  {
    name: 'gh_pr_merge',
    capability: 'zone-1-canonical-mutation',
    mutating: true,
    zone1Canonical: true,
  },
];

function makeTempRepo(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agentic-toolfloor-'));
  fs.mkdirSync(path.join(dir, '.ai', 'modules'), { recursive: true });
  fs.writeFileSync(path.join(dir, '.ai', 'core.md'), '# Core\n\n- Keep modules focused.\n');
  fs.writeFileSync(
    path.join(dir, '.ai', 'modules', 'communication-evidence.md'),
    '---\ndescription: Docs rules\n---\n\nWrite clear docs.\n',
  );
  fs.writeFileSync(
    path.join(dir, '.ai', 'modules', 'cloud-aws-cdk.md'),
    '---\ndescription: Cloud infra\n---\n\nUse OIDC.\n',
  );
  fs.writeFileSync(
    path.join(dir, 'manifest.json'),
    JSON.stringify({
      schemaVersion: '1.0',
      version: 'v2.28',
      rules: [{ id: 'R1', rfc: 'RFC-007' }],
    }),
  );
  fs.writeFileSync(
    path.join(dir, 'build-once-spa.config.json'),
    JSON.stringify({ aiContext: { rfc: { manifestPath: 'manifest.json' } } }),
  );
  return dir;
}

describe('Least-privilege tool floor, adapters & MCP filter (#66, RFC-007 §3)', () => {
  it('should render focused task-class adapters with embedded allowlists without drifting root adapters', async () => {
    const dir = makeTempRepo();
    const opts = { cwd: dir, serviceOverrides: { now: () => NOW } };
    try {
      await dispatchAgenticCli(['context', 'sync'], opts);

      const rendered = await dispatchAgenticCli(
        ['context', 'render-profile', '--profile', 'read-only-audit'],
        opts,
      );
      assert.equal(rendered.ok, true);
      assert.match(rendered.rawText ?? '', /<!-- tool-floor: taskClass=read-only-audit -->/);
      assert.match(rendered.rawText ?? '', /communication-evidence/);
      assert.doesNotMatch(rendered.rawText ?? '', /cloud-aws-cdk/);

      const written = await dispatchAgenticCli(
        [
          'context',
          'render-profile',
          '--profile',
          'docs-only',
          '--out',
          '.ai/docs-adapter.md',
        ],
        opts,
      );
      assert.equal(written.ok, true);
      assert.match(fs.readFileSync(path.join(dir, '.ai', 'docs-adapter.md'), 'utf8'), /taskClass=docs-only/);

      const badProfile = await dispatchAgenticCli([
        'context',
        'render-profile',
        '--profile',
        'invalid',
      ], opts);
      assert.equal(badProfile.ok, false);
      assert.equal(badProfile.exitCode, 2);

      const rootCheck = await dispatchAgenticCli(['context', 'check'], opts);
      assert.equal(rootCheck.ok, true);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('should filter MCP tools/list, fail closed on tools/call, preserve Zone 1, and honor AGENTIC_KILL_SWITCH', async () => {
    let executedCount = 0;
    const server = createFilteredMcpServer({
      taskClass: 'read-only-audit',
      tools: SAMPLE_MCP_TOOLS,
      executeTool: async (name) => {
        executedCount += 1;
        return { ok: true, name };
      },
    });

    const initRes = await server.handleRequest({ jsonrpc: '2.0', id: 1, method: 'initialize' });
    assert.equal(initRes.error, undefined);

    const listRes = await server.handleRequest({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
    const listed = (listRes.result as { tools: readonly McpToolDescriptor[] }).tools.map((t) => t.name);
    assert.deepEqual(listed, ['read_file', 'gh_issue_view']);

    const allowedCall = await server.handleRequest({
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: { name: 'read_file', arguments: {} },
    });
    assert.equal(allowedCall.error, undefined);
    assert.equal(executedCount, 1);

    const blockedWrite = await server.handleRequest({
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: { name: 'write_file', arguments: {} },
    });
    assert.equal(blockedWrite.error?.code, -32601);
    assert.equal(executedCount, 1);

    const unknownTool = await server.handleRequest({
      jsonrpc: '2.0',
      id: 5,
      method: 'tools/call',
      params: { name: 'does_not_exist' },
    });
    assert.equal(unknownTool.error?.code, -32601);

    const badMethod = await server.handleRequest({
      jsonrpc: '2.0',
      id: 6,
      method: 'tools/unknown',
    });
    assert.equal(badMethod.error?.code, -32601);

    for (const cls of CANONICAL_TASK_CLASSES) {
      const filtered = filterMcpToolsForTaskClass(SAMPLE_MCP_TOOLS, cls);
      assert.equal(filtered.exposedTools.some((t) => t.name === 'gh_pr_merge'), false);
    }

    const killSwitched = filterMcpToolsForTaskClass(SAMPLE_MCP_TOOLS, 'release-or-incident', { killSwitchActive: true });
    assert.equal(killSwitched.exposedTools.some((t) => t.name === 'origin_rollback'), false);
    assert.equal(killSwitched.exposedTools.some((t) => t.name === 'gh_pr_create'), false);
    assert.ok(killSwitched.blockedTools.some((b) => b.name === 'origin_rollback' && b.reason === 'KILL_SWITCH_ACTIVE'));
  });

  it('should enforce tool-floor CLI exit codes 0 (allowed/filter/render), 1 (denied), and 2 (usage error)', async () => {
    const allowed = await dispatchAgenticCli([
      'tool-floor',
      '--task-class',
      'read-only-audit',
      '--check-tool',
      'read_file',
    ]);
    assert.equal(allowed.ok, true);
    assert.equal(allowed.exitCode, undefined);

    const denied = await dispatchAgenticCli([
      'tool-floor',
      '--task-class',
      'read-only-audit',
      '--check-tool',
      'write_file',
    ]);
    assert.equal(denied.ok, false);
    assert.equal(denied.statusCode, 403);
    assert.equal(denied.exitCode, 1);

    const filteredCli = await dispatchAgenticCli([
      'tool-floor',
      '--task-class',
      'read-only-audit',
      '--tools-json',
      JSON.stringify(SAMPLE_MCP_TOOLS),
    ]);
    assert.equal(filteredCli.ok, true);
    assert.match(filteredCli.rawText ?? '', /2 exposed, 5 blocked/);

    const rendered = await dispatchAgenticCli([
      'tool-floor',
      '--task-class',
      'docs-only',
      '--render-adapter',
    ]);
    assert.equal(rendered.ok, true);
    assert.match(rendered.rawText ?? '', /<!-- tool-floor: taskClass=docs-only -->/);

    const badClass = await dispatchAgenticCli(['tool-floor', '--task-class', 'unknown']);
    assert.equal(badClass.ok, false);
    assert.equal(badClass.exitCode, 2);
  });
});
