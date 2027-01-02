import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { checkContext } from '../context/contextCheck.ts';
import { buildHandoff, HANDOFF_SECTIONS, parseHandoffNotes } from '../context/contextHandoff.ts';
import type { HandoffProbe } from '../context/contextHandoffProbe.ts';
import { initContext } from '../context/contextInit.ts';
import { loadContextSources } from '../context/contextSource.ts';
import { syncContext } from '../context/contextSync.ts';
import { cleanup, fixtureSettings, makeContextRepo } from './contextFixtures.ts';

const NOW = new Date('2026-12-18T00:00:00Z');
const FAKE_PROBE: HandoffProbe = {
  currentBranch: () => 'feat/x',
  headSha: () => 'abc1234',
  isDirty: () => false,
  listOpenPrs: (repo) => [{
    repo,
    number: 7,
    title: 'Add thing',
    branch: 'feat/x',
    deliveryState: 'delivery:in-progress',
  }],
};

async function findingsFor(core: string, env?: string) {
  const dir = makeContextRepo({ core, ...(env === undefined ? {} : { env }) });
  try {
    const settings = fixtureSettings();
    await syncContext({
      rootDir: dir,
      settings,
      rfcScoreRef: 'v1.0',
      dryRun: false,
    });

    return await checkContext({
      rootDir: dir,
      settings,
      rfcScoreRef: 'v1.0',
      now: NOW,
    });
  } finally {
    cleanup(dir);
  }
}

describe('context safety scans', () => {
  it('should flag absolute-path when a repo-scoped adapter contains a local user path', async () => {
    const result = await findingsFor('# Core\n\nSee /Users/someone/notes.\n');
    assert.ok(result.findings.some((f) => f.code === 'absolute-path'));
  });

  it('should skip the path rule when every target is an absolute-path target', async () => {
    const dir = makeContextRepo({ core: '# Core\n\nSee /Users/someone/notes.\n' });
    const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ctx-out-'));
    try {
      const settings = fixtureSettings({ targets: [{ kind: 'portable-profile', path: path.join(outDir, 'profile.md') }] });
      await syncContext({
        rootDir: dir,
        settings,
        rfcScoreRef: 'v1.0',
        dryRun: false,
      });
      const result = await checkContext({
        rootDir: dir,
        settings,
        rfcScoreRef: 'v1.0',
        now: NOW,
      });
      assert.equal(result.findings.some((f) => f.code === 'absolute-path'), false);
    } finally {
      cleanup(dir);
      cleanup(outDir);
    }
  });

  it('should flag secret-like tokens', async () => {
    const result = await findingsFor(`# Core\n\ntoken ghp_${'a'.repeat(30)}\n`);
    assert.ok(result.findings.some((f) => f.code === 'secret-like'));
  });

  it('should flag hand-typed RFC version pins in sources', async () => {
    const result = await findingsFor('# Core\n\nFollow RFC-001 v2.6 always.\n');
    assert.ok(result.findings.some((f) => f.code === 'hand-typed-pin'));
  });

  it('should warn without failing when an environment fact is stale', async () => {
    const env = '# Env\n\n- rg is absent (verifiedAt: 2026-01-01)\n- python3 is 3.9 (verifiedAt: 2026-12-10)\n';
    const result = await findingsFor('# Core\n\nok\n', env);
    const stale = result.findings.filter((f) => f.code === 'stale-env-fact');
    assert.equal(stale.length, 1);
    assert.equal(stale[0]?.severity, 'warning');
    assert.equal(result.ok, true);
  });
});

describe('context handoff', () => {
  it('should emit all seven required sections in order using fake services', async () => {
    const markdown = await buildHandoff({
      rootDir: '.',
      settings: fixtureSettings({
        handoff: {
          path: '.ai/handoff.md',
          repos: ['o/r'],
          staleEnvDays: 30,
        }
      }),
      sources: null,
      now: NOW,
      probe: FAKE_PROBE,
    });
    const headings = [...markdown.matchAll(/^## (.+)$/gm)].map((m) => m[1]);
    assert.deepEqual(headings, [...HANDOFF_SECTIONS]);
    assert.match(markdown, /o\/r#7 `feat\/x` — Add thing \(delivery: delivery:in-progress\)/);
  });

  it('should merge notes into the matching section when a notes file is provided', async () => {
    const notes = '## Decisions made\n- chose option C\n\n## Next steps\n1. open PR\n';
    assert.equal(parseHandoffNotes(notes).get('Decisions made')?.trim(), '- chose option C');

    const markdown = await buildHandoff({
      rootDir: '.',
      settings: fixtureSettings(),
      sources: null,
      notes,
      now: NOW,
      probe: FAKE_PROBE,
    });
    assert.match(markdown, /## Decisions made\n\n- chose option C/);
    assert.match(markdown, /## Pending decisions \+ owner\n\n_None recorded\._/);
  });

  it('should read sources for the env delta when sources are present', async () => {
    const dir = makeContextRepo({ env: '- old (verifiedAt: 2020-01-01)\n' });
    try {
      const sources = loadContextSources(dir, fixtureSettings());
      const markdown = await buildHandoff({
        rootDir: dir,
        settings: fixtureSettings(),
        sources,
        now: NOW,
        probe: FAKE_PROBE,
      });
      assert.match(markdown, /not verified within 30 days/);
    } finally {
      cleanup(dir);
    }
  });
});

describe('context init', () => {
  it('should scaffold once and be idempotent on the second run', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ctx-init-'));
    try {
      const settings = fixtureSettings();
      const first = initContext({
        rootDir: dir,
        settings,
        force: false,
        dryRun: false,
      });
      assert.deepEqual(first.map((a) => a.status), ['created', 'created', 'gitignore-updated']);

      const second = initContext({
        rootDir: dir,
        settings,
        force: false,
        dryRun: false,
      });
      assert.deepEqual(second.map((a) => a.status), ['skipped-exists', 'skipped-exists', 'gitignore-ok']);
      assert.equal(fs.readFileSync(path.join(dir, '.gitignore'), 'utf8').split('\n').filter((l) => l === '.ai/handoff.md').length, 1);
      const scaffold = fs.readFileSync(path.join(dir, '.ai', 'core.md'), 'utf8');
      assert.match(scaffold, /New tasks end at plan\/ticket creation/);
      assert.match(scaffold, /fresh explicit user approval before editing files/);
    } finally {
      cleanup(dir);
    }
  });

  it('should overwrite only when force is set', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ctx-init-'));
    try {
      const settings = fixtureSettings();
      initContext({
        rootDir: dir,
        settings,
        force: false,
        dryRun: false,
      });
      fs.writeFileSync(path.join(dir, '.ai', 'core.md'), 'custom');
      initContext({
        rootDir: dir,
        settings,
        force: false,
        dryRun: false,
      });
      assert.equal(fs.readFileSync(path.join(dir, '.ai', 'core.md'), 'utf8'), 'custom');
      const forced = initContext({
        rootDir: dir,
        settings,
        force: true,
        dryRun: false,
      });
      assert.equal(forced[0]?.status, 'overwritten');
    } finally {
      cleanup(dir);
    }
  });
});
