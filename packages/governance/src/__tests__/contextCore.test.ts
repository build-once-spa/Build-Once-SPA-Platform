import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { checkContext } from '../context/contextCheck.ts';
import { resolveRfcPin } from '../context/contextPins.ts';
import {
  GENERATED_HEADER,
  PIN_COMMENT,
  renderContextBody,
  renderForKind,
} from '../context/contextRender.ts';
import { loadContextSources } from '../context/contextSource.ts';
import { syncContext } from '../context/contextSync.ts';
import type { RfcPin } from '../context/types.ts';
import { cleanup, fixtureSettings, makeContextRepo } from './contextFixtures.ts';

const PIN: RfcPin = { manifestVersion: 'v9.9', rfcs: ['RFC-001', 'RFC-003'] };

async function checkIn(dir: string, settings = fixtureSettings(), now?: Date) {
  return checkContext({
    rootDir: dir,
    settings,
    rfcScoreRef: 'v1.0',
    ...(now === undefined ? {} : { now }),
  });
}

describe('context render', () => {
  it('should render byte-identical output when called twice with the same inputs', () => {
    const dir = makeContextRepo();
    try {
      const sources = loadContextSources(dir, fixtureSettings());
      assert.ok(sources);
      assert.equal(renderContextBody(sources, PIN), renderContextBody(sources, PIN));
    } finally {
      cleanup(dir);
    }
  });

  it('should index modules by description and stamp the generated header and pin', () => {
    const dir = makeContextRepo();
    try {
      const sources = loadContextSources(dir, fixtureSettings());
      assert.ok(sources);
      const out = renderForKind('agents-md', renderContextBody(sources, PIN));
      assert.ok(out.startsWith(GENERATED_HEADER));
      assert.match(out, /`release` — How to cut a release/);
      assert.equal(PIN_COMMENT.exec(out)?.[1], 'v9.9');
    } finally {
      cleanup(dir);
    }
  });

  it('should put cursor front matter before the generated header when kind is cursor-rules', () => {
    const out = renderForKind('cursor-rules', 'body\n');
    assert.ok(out.startsWith('---\n'));
    assert.ok(out.includes(`---\n${GENERATED_HEADER}`));
  });

  it('should resolve the pin from a fixture manifest with sorted unique RFC ids', async () => {
    const dir = makeContextRepo();
    try {
      const pin = await resolveRfcPin(dir, fixtureSettings(), 'v1.0');
      assert.deepEqual(pin, PIN);
    } finally {
      cleanup(dir);
    }
  });

  it('should fall back to the configured ref when the remote manifest is unreachable', async () => {
    const dir = makeContextRepo();
    try {
      const failing = async () => ({
        manifest: {
          schemaVersion: '1.0',
          version: 'x',
          name: 'f',
          defaultThresholds: {
            failUnder: 1,
            warnUnder: 1,
            failOnMust: true,
          },
          rules: [],
        },
        source: 'fallback(x)',
        sourceMode: 'fallback' as const,
      });
      const pin = await resolveRfcPin(dir, fixtureSettings({ rfc: { ref: 'v2.0' } }), 'v1.0', failing);
      assert.equal(pin.manifestVersion, 'v2.0');
    } finally {
      cleanup(dir);
    }
  });
});

describe('context sync and check', () => {
  it('should report zero findings after sync when sources are unchanged', async () => {
    const dir = makeContextRepo();
    try {
      await syncContext({
        rootDir: dir,
        settings: fixtureSettings(),
        rfcScoreRef: 'v1.0',
        dryRun: false,
      });
      const result = await checkIn(dir);
      assert.deepEqual(result.findings, []);
      assert.equal(result.ok, true);
    } finally {
      cleanup(dir);
    }
  });

  it('should not write files when dryRun is set', async () => {
    const dir = makeContextRepo();
    try {
      const result = await syncContext({
        rootDir: dir,
        settings: fixtureSettings(),
        rfcScoreRef: 'v1.0',
        dryRun: true,
      });
      assert.equal(result.entries[0]?.status, 'created');
      assert.equal(fs.existsSync(path.join(dir, 'AGENTS.md')), false);
    } finally {
      cleanup(dir);
    }
  });

  it('should flag adapter-missing when the adapter was never generated', async () => {
    const dir = makeContextRepo();
    try {
      const result = await checkIn(dir);
      assert.ok(result.findings.some((f) => f.code === 'adapter-missing'));
    } finally {
      cleanup(dir);
    }
  });

  it('should flag adapter-drift when the adapter is hand-edited', async () => {
    const dir = makeContextRepo();
    try {
      await syncContext({
        rootDir: dir,
        settings: fixtureSettings(),
        rfcScoreRef: 'v1.0',
        dryRun: false,
      });
      fs.appendFileSync(path.join(dir, 'AGENTS.md'), 'hand edit\n');
      const result = await checkIn(dir);
      assert.ok(result.findings.some((f) => f.code === 'adapter-drift'));
      assert.equal(result.ok, false);
    } finally {
      cleanup(dir);
    }
  });

  it('should flag pin-stale and pin-missing when the adapter pin differs or is absent', async () => {
    const dir = makeContextRepo();
    try {
      await syncContext({
        rootDir: dir,
        settings: fixtureSettings(),
        rfcScoreRef: 'v1.0',
        dryRun: false,
      });
      const adapter = path.join(dir, 'AGENTS.md');
      const original = fs.readFileSync(adapter, 'utf8');
      fs.writeFileSync(adapter, original.replace('manifest=v9.9', 'manifest=v1.1'));
      assert.ok((await checkIn(dir)).findings.some((f) => f.code === 'pin-stale'));
      fs.writeFileSync(adapter, original.replace(PIN_COMMENT, ''));
      assert.ok((await checkIn(dir)).findings.some((f) => f.code === 'pin-missing'));
    } finally {
      cleanup(dir);
    }
  });

  it('should accept the budget boundary of 16384 bytes and reject 16385', async () => {
    const dir = makeContextRepo();
    try {
      const settings = fixtureSettings();
      const pad = (n: number) => fs.writeFileSync(path.join(dir, '.ai', 'core.md'), `# Core\n\n${'x'.repeat(n)}\n`);
      pad(1);
      const baseline = (await checkIn(dir, settings)).l0Bytes;
      assert.ok(baseline > 0);
      pad(1 + (16384 - baseline));
      const atLimit = await checkIn(dir, settings);
      assert.equal(atLimit.l0Bytes, 16384);
      assert.equal(atLimit.findings.some((f) => f.code === 'budget-exceeded'), false);
      await syncContext({
        rootDir: dir,
        settings,
        rfcScoreRef: 'v1.0',
        dryRun: false,
      });
      assert.equal((await checkIn(dir, settings)).ok, true);
      pad(1 + (16385 - baseline));
      await syncContext({
        rootDir: dir,
        settings,
        rfcScoreRef: 'v1.0',
        dryRun: false,
      });
      const over = await checkIn(dir, settings);
      assert.equal(over.l0Bytes, 16385);
      assert.ok(over.findings.some((f) => f.code === 'budget-exceeded'));
    } finally {
      cleanup(dir);
    }
  });

  it('should flag source-missing when no core file exists', async () => {
    const dir = makeContextRepo();
    try {
      fs.rmSync(path.join(dir, '.ai', 'core.md'));
      const result = await checkIn(dir);
      assert.equal(result.findings[0]?.code, 'source-missing');
    } finally {
      cleanup(dir);
    }
  });
});
