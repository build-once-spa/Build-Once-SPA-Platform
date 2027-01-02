import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  DEFENSE_COST_ROWS,
  ENCLAVE_PROFILES,
  FMV_DURATION_SEC,
  FMV_FPS,
  FMV_FRAME_STEP_SEC,
  computeDefenseRoi,
  computeTelemetryAtTime,
  evaluateEnclaveBoundaryProbe,
  renderMissionConsoleHtml,
  runAllEnclaveBoundaryAudit,
} from '@build-once-spa/example-mission-console';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MISSION_DIST = path.resolve(__dirname, '../../examples/mission-console/dist');

describe('Air-Gapped GovCloud Build-Once & Flight-Test FMV Console POC', () => {
  it('should compute deterministic frame telemetry, enforce enclave boundary probes, and render Sky-High + Single views [SPEC-BIZ-002]', () => {
    const t0 = computeTelemetryAtTime(0);
    const t10 = computeTelemetryAtTime(10);
    assert.equal(t0.frameNum, 0);
    assert.equal(t10.frameNum, 240);
    assert.ok(t10.altitudeFt > 27000 && t10.airspeedKts > 350);

    const gov = ENCLAVE_PROFILES.find((e) => e.id === 'govcloud-stg');
    const scif = ENCLAVE_PROFILES.find((e) => e.id === 'airgap-scif');
    assert.ok(gov && scif);

    const govBlock = evaluateEnclaveBoundaryProbe(gov, 'unauthenticated-access', false);
    assert.equal(govBlock.allowed, false);
    assert.equal(govBlock.httpStatus, '403 Forbidden');

    const scifBlock = evaluateEnclaveBoundaryProbe(scif, 'external-cdn-egress', false);
    assert.equal(scifBlock.allowed, false);
    assert.equal(scifBlock.httpStatus, 'BLOCKED (0 Egress)');

    const audit = runAllEnclaveBoundaryAudit(false);
    assert.equal(audit.totalChecks, 4);
    assert.equal(audit.enforcedChecks, 4);

    const html = renderMissionConsoleHtml({
      enclave: gov,
      enclaveViewMode: 'sky-high-matrix',
      boundaryVerdicts: audit.verdicts,
      resolvedBasePath: '/govcloud/previews/pr-208',
      browserPathname: '/Build-Once-SPA-Platform/defense/#/enclave/govcloud-stg',
      assetUrl: '/govcloud/previews/pr-208/assets/mission-console.js',
      versionSha: 'abc12345',
      networkProof: {
        brokenUrl: '/assets/mission-console.js',
        brokenHttpStatus: '404 Not Found',
        liveHttpStatus: '200 OK',
        liveBytes: 18500,
        liveSha256: 'cafebabe12345678',
      },
      previewUnlocked: false,
      activeSourceId: 'flir-thermal',
      activeClipLabel: 'FLIR Thermal IR (Offline 24fps)',
      isPlaying: true,
      markers: [],
      calcEnclaves: 4,
      calcReleasesPerMonth: 8,
    });

    assert.ok(html.includes('Sky-High All-Enclave Matrix'));
    assert.ok(html.includes('Terminology &amp; Plain-English Reference'), 'Defense console must include formal + plain-English glossary');
    assert.ok(html.includes('Non-classified Internet Protocol Router Network'), 'Glossary must formally expand NIPR');
    assert.ok(html.includes('<abbr title='), 'Acronyms must include hover definitions');
    assert.ok(html.includes('id="cold-start-audit-banner"'), 'Cold-start strip must display immediate inline enclave audit status');
    assert.ok(html.includes('id="enclave-audit-results"'), 'Audit verdicts container must expose scroll anchor');
    assert.ok(html.includes('id="enclave-pm-scorecard"'), 'Audit panel must render prominent PM Plain-English Scorecard');
    assert.ok(html.includes('4 of 4 Enclave Checks Passed — 0 Rebuilds · 0 Internet Leaks · 1 Security Sign-Off (ATO) Instead of 4'), 'Scorecard must state plain-English enclave verdict');
    assert.ok(html.includes('What Just Happened (Plain English):'), 'Scorecard must explain what the 4-enclave audit proved');
    assert.ok(html.includes('✓ PASS · ATTACK BLOCKED (PROTECTED)'), 'Blocked unauthenticated preview must render green/teal PASS protected badge');
    assert.ok(html.includes('✓ PASS · 0 INTERNET LEAKS'), 'Air-gapped enclaves must render green/teal PASS 0 internet leaks badge');
    assert.ok(html.includes('✓ PASS · AUTHORIZED ACCESS'), 'Authorized enclave must render green PASS authorized badge');
    assert.ok(html.includes('HTTP 403') && html.includes('HTTP 200'), 'Technical HTTP status pills must appear alongside PM badges');
    assert.ok(html.includes('Scenario Tested:') && html.includes('What Happened &amp; Why It Matters:') && html.includes('Technical Proof:'), 'Each verdict card must expose 3 scannable lines');
    assert.equal(html.includes('✕ DENY') || html.includes('DENY 403') || html.includes('DENY BLOCKED'), false, 'Expected defensive blocks must never render confusing DENY prefixes');
    assert.ok(html.includes('HTTP 403 Sovereign Preview Gate'));
    assert.ok(html.includes('LIVE SYNCHRONIZED TELEMETRY'));
    assert.ok(html.includes('class="active" data-fmv-source="flir-thermal"'));
    assert.ok(html.includes('class="fmv-hud"') && html.includes('id="btn-fs"') && html.includes('id="fmv-scrubber"'), 'Cinema HUD, fullscreen toggle, and scrubber must be integrated inside .viewport');
    assert.ok(html.includes('id="btn-frame-back"') && html.includes('id="btn-frame-fwd"'), 'Frame-step controls must render inside the Cinema HUD');
    const debriefStrip = html.slice(html.indexOf('class="fmv-debrief-strip"'), html.indexOf('class="telem-card"'));
    assert.equal(debriefStrip.includes('<button'), false, 'Zero interactive buttons may render outside #fmv-viewport inside .fmv-debrief-strip');
    assert.equal(html.includes('<video id="fmv-video" playsinline controls'), false, 'Native <video controls> must not collide with Cinema overlay HUD');
    assert.ok(html.includes('cafebabe12345678'));
    assert.equal(html.includes('<iframe'), false);
    assert.equal(DEFENSE_COST_ROWS.length, 4);

    assert.equal(FMV_DURATION_SEC, 120);
    assert.equal(FMV_FPS, 24);
    assert.equal(FMV_FRAME_STEP_SEC, 1 / 24);
    assert.equal(t0.airspeedKts, 426);
    assert.deepEqual(computeDefenseRoi(4, 8), {
      avoidedRebuildsYr: 288,
      savedHoursYr: 403,
      savedDollarsYr: 54405,
    });
    assert.ok(html.includes('id="t-spd">426 kts'), 'SSR telemetry must derive from computeTelemetryAtTime(0)');
    assert.equal(html.includes('412 kts'), false, 'Stale hardcoded airspeed must not render');
    assert.ok(html.includes(`id="fmv-scrubber" class="scrubber fmv-hud-scrubber" type="range" min="0" max="${FMV_DURATION_SEC}" step="${FMV_FRAME_STEP_SEC}"`));
    assert.ok(html.includes('aria-valuetext="0.00 seconds of 120 seconds (frame 0 at 24 fps)"'));
    assert.ok(html.includes('Target Enclaves (2–8') && html.includes('Releases / Month (2–24)'));
    assert.ok(html.includes('403 hrs/yr (blended eng + ATO review)'));
    assert.ok(html.includes('$54,405/yr (@ $135/hr blended)'));
    assert.equal(html.includes('eng-hrs/yr'), false, 'Blended review hours must not be labeled engineering-only');

    const localEmptyHtml = renderMissionConsoleHtml({
      enclave: gov,
      enclaveViewMode: 'single-enclave',
      boundaryVerdicts: audit.verdicts,
      resolvedBasePath: '/govcloud/previews/pr-208',
      browserPathname: '/Build-Once-SPA-Platform/defense/#/enclave/govcloud-stg',
      assetUrl: '/govcloud/previews/pr-208/assets/mission-console.js',
      versionSha: 'abc12345',
      networkProof: {
        brokenUrl: '/assets/mission-console.js',
        brokenHttpStatus: '404 Not Found',
        liveHttpStatus: '200 OK',
        liveBytes: 18500,
        liveSha256: 'cafebabe12345678',
      },
      previewUnlocked: false,
      activeSourceId: 'local-file',
      activeClipLabel: 'Local Video (Zero Upload)',
      hasLoadedLocalFile: false,
      isPlaying: false,
      markers: [],
      calcEnclaves: 4,
      calcReleasesPerMonth: 8,
    });
    assert.ok(localEmptyHtml.includes('id="fmv-empty-state"'), 'Unloaded local-file tab must render explicit empty state');
    assert.ok(localEmptyHtml.includes('id="fmv-scrubber"') && localEmptyHtml.includes('disabled aria-disabled="true"'), 'Unloaded local-file tab must disable scrubber and transport controls');

    const localLoadedHtml = renderMissionConsoleHtml({
      enclave: gov,
      enclaveViewMode: 'single-enclave',
      boundaryVerdicts: audit.verdicts,
      resolvedBasePath: '/govcloud/previews/pr-208',
      browserPathname: '/Build-Once-SPA-Platform/defense/#/enclave/govcloud-stg',
      assetUrl: '/govcloud/previews/pr-208/assets/mission-console.js',
      versionSha: 'abc12345',
      networkProof: {
        brokenUrl: '/assets/mission-console.js',
        brokenHttpStatus: '404 Not Found',
        liveHttpStatus: '200 OK',
        liveBytes: 18500,
        liveSha256: 'cafebabe12345678',
      },
      previewUnlocked: false,
      activeSourceId: 'local-file',
      activeClipLabel: 'Local File: flight-test.mp4',
      hasLoadedLocalFile: true,
      isPlaying: true,
      markers: [],
      calcEnclaves: 4,
      calcReleasesPerMonth: 8,
    });
    const loadedFmvSlice = localLoadedHtml.slice(
      localLoadedHtml.indexOf('id="fmv-console"'),
      localLoadedHtml.indexOf('id="enclave-roi"'),
    );
    assert.equal(loadedFmvSlice.includes('id="fmv-empty-state"'), false, 'Loaded local video must hide empty state');
    assert.equal(loadedFmvSlice.includes('disabled aria-disabled="true"'), false, 'Loaded local video must enable scrubber and transport controls');
  });

  it('should emit content-hashed mission-console.<hash>.js, runtime bootstrap, and version.json', async () => {
    if (!fsSync.existsSync(path.join(MISSION_DIST, 'index.html'))) {
      execFileSync('npm', ['run', 'build', '-w', '@build-once-spa/example-mission-console'], {
        cwd: path.resolve(__dirname, '../..'),
        stdio: 'pipe',
      });
    }
    const html = await fs.readFile(path.join(MISSION_DIST, 'index.html'), 'utf8');
    const hashed = /assets\/mission-console\.([A-Za-z0-9_-]{8})\.js/.exec(html);
    assert.ok(hashed?.[0], 'Expected content-hashed assets/mission-console.<hash>.js');
    assert.ok(html.includes('__BUILD_ONCE_RESOLVE_ASSET__'));
    await fs.access(path.join(MISSION_DIST, hashed[0]));

    const manifest = JSON.parse(await fs.readFile(path.join(MISSION_DIST, 'version.json'), 'utf8'));
    assert.equal(manifest.appName, 'build-once-spa-mission-console');

    const seen = new Set<string>();
    const crawl = async (absPath: string): Promise<void> => {
      if (seen.has(absPath)) return;
      seen.add(absPath);
      const src = await fs.readFile(absPath, 'utf8');
      for (const m of src.matchAll(/(?:from|import)\s+['"]([^'"]+)['"]/g)) {
        const specifier = m[1];
        assert.ok(specifier && specifier.startsWith('.'), `Unexpected bare specifier "${specifier}" in ${absPath}`);
        await crawl(path.resolve(path.dirname(absPath), specifier));
      }
    };
    await crawl(path.join(MISSION_DIST, hashed[0]));
    assert.ok(seen.size >= 1, 'Expected verified self-contained ESM bundle');
  });
});
