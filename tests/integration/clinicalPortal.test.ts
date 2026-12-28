import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fsSync from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  ABAC_PRINCIPALS,
  CLINICAL_PM_SCORECARD_COPY,
  INSTITUTION_MOUNTS,
  SYNTHETIC_INTAKE_CASES,
  computePortalCostEstimate,
  evaluateAbacAccess,
  formatPrivateEdgeCost,
  renderClinicalPortalHtml,
  runFullBoundaryVerificationSuite,
} from '@build-once-spa/example-clinical-portal';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORTAL_DIST = path.resolve(__dirname, '../../examples/clinical-portal/dist');

describe('Regulated Clinical & GovCloud Enclave Build-Once Portal', () => {
  it('should render Sky-High Admin overview, Isolated Role boundary tester, and PR preview gate cleanly', () => {
    const north = INSTITUTION_MOUNTS[0];
    const superAdmin = ABAC_PRINCIPALS[0];
    const westCoord = ABAC_PRINCIPALS.find((p) => p.id === 'west-coord');
    assert.ok(north && superAdmin && westCoord);

    const proof = {
      status: 'verified' as const,
      brokenUrl: '/assets/clinical-portal.js',
      brokenHttpStatus: '404 Not Found',
      liveUrl: '/hospital-north/assets/clinical-portal.js',
      liveHttpStatus: '200 OK',
      liveBytes: 14200,
      liveSha256: 'deadbeef12345678',
    };

    const skyHighHtml = renderClinicalPortalHtml({
      activeMount: north,
      resolvedBasePath: '/hospital-north',
      browserPathname: '/Build-Once-SPA-Platform/hospital-north/cases',
      assetUrl: '/hospital-north/assets/clinical-portal.js',
      previewUnlocked: false,
      abacViewMode: 'sky-high-admin',
      activePrincipal: superAdmin,
      versionSha: 'abc12345',
      cases: SYNTHETIC_INTAKE_CASES,
      auditLog: [],
      suiteSummary: '',
      networkProof: proof,
      calcTenants: 4,
      calcSeats: 10,
    });
    assert.ok(skyHighHtml.includes('Sky-High Control-Plane Inventory'));
    assert.ok(skyHighHtml.includes('CASE-1042'));
    assert.ok(skyHighHtml.includes('ATO-9001'));
    assert.ok(skyHighHtml.includes('deadbeef12345678'));

    const defaultEstimate = computePortalCostEstimate(4, 10);
    assert.equal(defaultEstimate.paasAnnual, 61200);
    assert.equal(defaultEstimate.awsAnnual, 24);
    assert.equal(defaultEstimate.awsMonthlyEquivalent, 2);
    assert.equal(defaultEstimate.netSavings, 61176);
    assert.equal(formatPrivateEdgeCost(defaultEstimate), '~$24/yr (~$2.00/mo equivalent)');
    assert.equal(computePortalCostEstimate(1, 3).paasAnnual, 30000);
    assert.equal(computePortalCostEstimate(15, 40).paasAnnual, 186000);
    assert.ok(skyHighHtml.includes('$30,000–$186,000/yr'));
    assert.ok(skyHighHtml.includes('$61,200/yr'));
    assert.ok(skyHighHtml.includes('$24/yr (~$2.00/mo equivalent)'));
    assert.equal(skyHighHtml.includes('$0.05–$1.50/mo floor'), false, 'Monthly-equivalent label must match displayed annual figure');
    assert.ok(skyHighHtml.includes('Hospitals / Enclaves (1–15)') && skyHighHtml.includes('Engineering Seats (3–40)'));
    assert.ok(skyHighHtml.includes('aria-valuetext="4 hospitals or enclaves (range 1 to 15)"'));
    assert.ok(skyHighHtml.includes('aria-valuetext="10 engineering seats (range 3 to 40)"'));

    const isolatedHtml = renderClinicalPortalHtml({
      activeMount: north,
      resolvedBasePath: '/clinic-west',
      browserPathname: '/Build-Once-SPA-Platform/clinic-west/cases',
      assetUrl: '/clinic-west/assets/clinical-portal.js',
      previewUnlocked: false,
      abacViewMode: 'isolated-role',
      activePrincipal: westCoord,
      versionSha: 'abc12345',
      cases: SYNTHETIC_INTAKE_CASES,
      auditLog: [],
      suiteSummary: '',
      networkProof: proof,
      calcTenants: 4,
      calcSeats: 10,
    });
    assert.ok(isolatedHtml.includes('Partition-Blocked in SAME Shared Table'));
    assert.ok(isolatedHtml.includes('[REDACTED BY IAM LEADINGKEYS]'));
    assert.ok(isolatedHtml.includes('Attempt Cross-Tenant Read'));

    const prMount = INSTITUTION_MOUNTS.find((m) => m.previewTokenRequired);
    assert.ok(prMount);
    const gatedHtml = renderClinicalPortalHtml({
      activeMount: prMount,
      resolvedBasePath: '/previews/pr-142',
      browserPathname: '/Build-Once-SPA-Platform/previews/pr-142/cases',
      assetUrl: '/previews/pr-142/assets/clinical-portal.js',
      previewUnlocked: false,
      abacViewMode: 'sky-high-admin',
      activePrincipal: superAdmin,
      versionSha: 'abc12345',
      cases: SYNTHETIC_INTAKE_CASES,
      auditLog: [],
      suiteSummary: '',
      networkProof: proof,
      calcTenants: 4,
      calcSeats: 10,
    });
    assert.ok(gatedHtml.includes('HTTP 403 Preview Gate Active'));
  });

  it('should enforce IAM LeadingKeys cross-tenant denies, RBAC action denies, and pass all 7 boundary suite probes [SPEC-BIZ-001]', () => {
    const northCoord = ABAC_PRINCIPALS.find((p) => p.id === 'north-coord');
    const northAdmin = ABAC_PRINCIPALS.find((p) => p.id === 'north-admin');
    const northCase = SYNTHETIC_INTAKE_CASES.find((c) => c.institutionId === 'hospital-north');
    const westCase = SYNTHETIC_INTAKE_CASES.find((c) => c.institutionId === 'clinic-west');
    assert.ok(northCoord && northAdmin && northCase && westCase);

    const sameSiteRead = evaluateAbacAccess(northCoord, northCase, 'GetItem');
    assert.equal(sameSiteRead.allowed, true);
    assert.equal(sameSiteRead.httpStatus, 200);

    const crossSiteRead = evaluateAbacAccess(northCoord, westCase, 'GetItem');
    assert.equal(crossSiteRead.allowed, false);
    assert.equal(crossSiteRead.code, 'IAM_LEADING_KEYS_DENY');

    const coordApprove = evaluateAbacAccess(northCoord, northCase, 'UpdateStatus');
    assert.equal(coordApprove.allowed, false);
    assert.equal(coordApprove.code, 'RBAC_ROLE_DENY');

    const adminApprove = evaluateAbacAccess(northAdmin, northCase, 'UpdateStatus');
    assert.equal(adminApprove.allowed, true);

    const suite = runFullBoundaryVerificationSuite(SYNTHETIC_INTAKE_CASES);
    assert.equal(suite.totalProbes, 7);
    assert.equal(suite.passedAssertions, 7);

    const firstMount = INSTITUTION_MOUNTS[0];
    const firstPrincipal = ABAC_PRINCIPALS[0];
    assert.ok(firstMount && firstPrincipal);

    const summary = CLINICAL_PM_SCORECARD_COPY.headline;
    const postProofHtml = renderClinicalPortalHtml({
      activeMount: firstMount,
      resolvedBasePath: '/hospital-north',
      browserPathname: '/Build-Once-SPA-Platform/hospital-north/cases',
      assetUrl: '/hospital-north/assets/clinical-portal.js',
      previewUnlocked: false,
      abacViewMode: 'sky-high-admin',
      activePrincipal: firstPrincipal,
      versionSha: 'abc12345',
      cases: SYNTHETIC_INTAKE_CASES,
      auditLog: suite.decisions,
      suiteSummary: summary,
      networkProof: {
        status: 'verified',
        brokenUrl: '/assets/clinical-portal.js',
        brokenHttpStatus: '404 Not Found',
        liveUrl: '/hospital-north/assets/clinical-portal.js',
        liveHttpStatus: '200 OK',
        liveBytes: 14200,
        liveSha256: 'deadbeef12345678',
      },
      calcTenants: 4,
      calcSeats: 10,
    });
    assert.ok(postProofHtml.includes('id="cold-start-proof-banner"'), 'Cold-start strip must display immediate inline proof status');
    assert.ok(postProofHtml.includes('Re-Run 7-Probe Proof (7/7 Passed)'), 'Cold-start CTA label must confirm completion inline');
    assert.ok(postProofHtml.includes('id="abac-proof-results"') && postProofHtml.includes('id="abac-audit-panel"'), 'Scroll anchors for Section 2 audit trace must render');
    assert.ok(postProofHtml.includes('id="abac-pm-scorecard"'), 'Audit panel must render prominent PM Plain-English Scorecard');
    assert.ok(postProofHtml.includes('7 of 7 Security Checks Passed — 0 Patient Data Leaks · Safe for Multi-Hospital Scale'), 'Scorecard must state plain-English PM verdict');
    assert.ok(postProofHtml.includes('What Just Happened (Plain English):'), 'Scorecard must explain what the audit simulated in plain English');
    assert.ok(postProofHtml.includes('✓ PASS · ATTACK BLOCKED (PROTECTED)'), 'Blocked probes must render green/teal PASS protected badge');
    assert.ok(postProofHtml.includes('✓ PASS · AUTHORIZED ACCESS'), 'Authorized probes must render green PASS authorized badge');
    assert.ok(postProofHtml.includes('HTTP 403') && postProofHtml.includes('HTTP 200'), 'Technical HTTP status pills must appear alongside PM badges');
    assert.ok(postProofHtml.includes('Scenario Tested:') && postProofHtml.includes('What Happened &amp; Why It Matters:') && postProofHtml.includes('Technical Proof:'), 'Each probe card must expose 3 scannable lines');
    assert.equal(postProofHtml.includes('✕ DENY'), false, 'Expected defensive blocks must never render confusing red ✕ DENY badges');
    assert.equal((postProofHtml.match(/class="audit-row /g) ?? []).length, 7, 'All 7 boundary suite probes must render without truncation');
  });

  it('should emit content-hashed clinical-portal.<hash>.js, runtime bootstrap, and version.json', async () => {
    if (!fsSync.existsSync(path.join(PORTAL_DIST, 'index.html'))) {
      execFileSync('npm', ['run', 'build', '-w', '@build-once-spa/example-clinical-portal'], {
        cwd: path.resolve(__dirname, '../..'),
        stdio: 'pipe',
      });
    }
    const html = await fs.readFile(path.join(PORTAL_DIST, 'index.html'), 'utf8');
    const hashed = /assets\/clinical-portal\.([A-Za-z0-9_-]{8})\.js/.exec(html);
    assert.ok(hashed?.[0], 'Expected content-hashed assets/clinical-portal.<hash>.js');
    assert.ok(html.includes('__BUILD_ONCE_RESOLVE_ASSET__'));
    await fs.access(path.join(PORTAL_DIST, hashed[0]));

    const manifest = JSON.parse(await fs.readFile(path.join(PORTAL_DIST, 'version.json'), 'utf8'));
    assert.equal(manifest.appName, 'build-once-spa-clinical-portal');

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
    await crawl(path.join(PORTAL_DIST, hashed[0]));
    assert.ok(seen.size >= 1, 'Expected verified self-contained ESM bundle');
  });
});
