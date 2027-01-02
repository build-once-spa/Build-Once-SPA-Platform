import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { dispatchAgenticCli } from '../index.ts';
import { auditAgentTooling } from '../inventory/index.ts';
import { appendSessionTelemetry } from '../observability/telemetryLedger.ts';

const NOW = () => new Date('2026-12-28T12:00:00Z');

const buildCleanFixture = (): string => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-inv-e2e-'));
  fs.mkdirSync(path.join(dir, 'skills', 'rfc-audit', 'scripts'), { recursive: true });
  fs.mkdirSync(path.join(dir, '.ai', 'modules'), { recursive: true });
  fs.mkdirSync(path.join(dir, '.github', 'workflows'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'installed', 'codex', 'rfc-audit', 'scripts'), { recursive: true });

  const skillBody = [
    '---',
    'name: rfc-audit',
    'description: Audits repository compliance against pinned engineering RFCs.',
    'manifest: v2.49',
    '---',
    '',
    'Run `node scripts/verify.ts` or `build-once-agentic context check`.',
  ].join('\n');
  fs.writeFileSync(path.join(dir, 'skills', 'rfc-audit', 'SKILL.md'), skillBody);
  fs.writeFileSync(path.join(dir, 'skills', 'rfc-audit', 'scripts', 'verify.ts'), 'export const ok = true;\n');
  fs.writeFileSync(path.join(dir, 'installed', 'codex', 'rfc-audit', 'SKILL.md'), skillBody);
  fs.writeFileSync(path.join(dir, 'installed', 'codex', 'rfc-audit', 'scripts', 'verify.ts'), 'export const ok = true;\n');

  fs.writeFileSync(path.join(dir, '.ai', 'modules', 'skills-index.md'), '- `rfc-audit`: RFC compliance audit\n');
  fs.writeFileSync(path.join(dir, 'TASKS.md'), '## Task 1: Audit\nDelegate to `rfc-audit`.\n');
  fs.writeFileSync(path.join(dir, '.github', 'workflows', 'audit.yml'), 'jobs:\n  audit:\n    steps:\n      - run: echo rfc-audit\n');
  fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ name: 'fixture', scripts: { audit: 'node skills/rfc-audit/scripts/verify.ts' } }));

  return dir;
};

describe('agentToolingInventory (#196)', () => {
  it('passes clean repo with matching pins, checksums, and unknown observe usage when absent', () => {
    const dir = buildCleanFixture();
    try {
      const report = auditAgentTooling({
        rootDir: dir,
        now: NOW,
        config: {
          severity: 'enforce',
          canonicalPins: { manifest: 'v2.49' },
          installTargets: [{ harness: 'codex', sourceDir: 'skills', targetDir: 'installed/codex' }],
        },
      });
      assert.equal(report.ok, true);
      assert.equal(report.exitCode, 0);
      assert.equal(report.findings.length, 0);
      assert.equal(report.usage.status, 'unknown');
      assert.equal(report.countsByKind.skill, 1);
      assert.equal(report.countsByKind.task, 1);
      assert.equal(report.countsByKind.workflow, 1);
      assert.equal(report.countsByKind.tool, 1);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('detects dangling refs, stale pins, missing frontmatter, unindexed/near-duplicate skills, and install drift', () => {
    const dir = buildCleanFixture();
    try {
      fs.mkdirSync(path.join(dir, 'skills', 'rfc_audit_dup'), { recursive: true });
      fs.writeFileSync(
        path.join(dir, 'skills', 'rfc_audit_dup', 'SKILL.md'),
        '---\nname: rfc_audit_dup\ndescription: Audits repository compliance against pinned engineering RFCs.\nmanifest: v2.34\n---\nSee `missing/script.ts` and `build-once-agentic nonexistent-cmd`.\n',
      );
      fs.mkdirSync(path.join(dir, 'skills', 'broken-meta'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'skills', 'broken-meta', 'SKILL.md'), '# Missing frontmatter\n');
      fs.writeFileSync(path.join(dir, 'installed', 'codex', 'rfc-audit', 'SKILL.md'), 'drifted content');

      const report = auditAgentTooling({
        rootDir: dir,
        now: NOW,
        config: {
          severity: 'enforce',
          canonicalPins: { manifest: 'v2.49' },
          installTargets: [{ harness: 'codex', sourceDir: 'skills', targetDir: 'installed/codex' }],
        },
      });
      const codes = new Set(report.findings.map((f) => f.code));
      assert.equal(report.ok, false);
      assert.equal(report.exitCode, 1);
      assert.equal(codes.has('DANGLING_PATH_REF'), true);
      assert.equal(codes.has('DANGLING_CLI_REF'), true);
      assert.equal(codes.has('STALE_PIN'), true);
      assert.equal(codes.has('MISSING_SKILL_FRONTMATTER'), true);
      assert.equal(codes.has('UNINDEXED_SKILL'), true);
      assert.equal(codes.has('NEAR_DUPLICATE_SKILL'), true);
      assert.equal(codes.has('INSTALL_CHECKSUM_DRIFT'), true);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('consumes observe telemetry ledger aggregates and honors severity modes and CLI exit codes', async () => {
    const dir = buildCleanFixture();
    try {
      const ledgerPath = path.join(dir, '.ai', 'telemetry', 'sessions.jsonl');
      for (let i = 0; i < 3; i += 1) {
        appendSessionTelemetry({
          repo: 'org/repo',
          taskClass: 'code-and-unit-test',
          toolId: 'codex',
          modelId: 'gpt-5',
          costClass: 'C2',
          toolsUsed: ['manual-sync-helper'],
          filesTouchedCount: 1,
          commandsRunCount: 1,
          gateOutcomes: { lint: 'pass' },
          handbackCount: 0,
        }, { rootDir: dir, ledgerPath, now: NOW });
      }

      const cfgPath = path.join(dir, 'agent-tooling.json');
      fs.writeFileSync(cfgPath, JSON.stringify({
        severity: 'enforce',
        canonicalPins: { manifest: 'v2.49' },
        observeLedgerPath: '.ai/telemetry/sessions.jsonl',
        installTargets: [{ harness: 'codex', sourceDir: 'skills', targetDir: 'installed/codex' }],
      }));

      const cliPass = await dispatchAgenticCli(
        [
          'audit-agent-tooling',
          '--root',
          dir,
          '--config',
          cfgPath,
          '--format',
          'json',
          '--dry-run',
        ],
        { cwd: dir, serviceOverrides: { now: NOW } },
      );
      assert.equal(cliPass.exitCode, 0);
      const data = JSON.parse(cliPass.rawText ?? '{}');
      assert.equal(data.usage.status, 'available');
      assert.equal(data.usage.sessionCount, 3);
      assert.deepEqual(data.usage.repeatedTools, ['manual-sync-helper']);
      assert.deepEqual(data.usage.unusedSkills, ['rfc-audit']);

      fs.writeFileSync(path.join(dir, 'TASKS.md'), '## Task 2: Unmapped\nDo manual work.\n');
      const cliFail = await dispatchAgenticCli(
        [
          'audit-agent-tooling',
          '--root',
          dir,
          '--config',
          cfgPath,
          '--format',
          'markdown',
        ],
        { cwd: dir, serviceOverrides: { now: NOW } },
      );
      assert.equal(cliFail.exitCode, 1);
      assert.match(cliFail.rawText ?? '', /UNMAPPED_TASK_OR_WORKFLOW/);

      const cliWarn = await dispatchAgenticCli(
        [
          'audit-agent-tooling',
          '--root',
          dir,
          '--config',
          cfgPath,
          '--severity',
          'warn',
          '--compact',
        ],
        { cwd: dir, serviceOverrides: { now: NOW } },
      );
      assert.equal(cliWarn.exitCode, 0);
      assert.match(cliWarn.rawText ?? '', /AGENT_TOOLING PASS severity=warn/);

      const cliBad = await dispatchAgenticCli([
        'audit-agent-tooling',
        '--root',
        dir,
        '--format',
        'csv',
      ], { cwd: dir });
      assert.equal(cliBad.exitCode, 2);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
