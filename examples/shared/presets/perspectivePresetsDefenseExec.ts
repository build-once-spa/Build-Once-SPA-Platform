import type { RolePerspectiveTab } from '../layout-dogfood/index.ts';
import { ROLE_PERSPECTIVE_LABEL_KEY, resolveRolePerspectiveLabel } from './presetsCopy.ts';

/** Executive & academic role perspectives for the Air-Gapped GovCloud & Defense FMV Console. */
export const DEFENSE_EXEC_PERSPECTIVES: ReadonlyArray<RolePerspectiveTab> = [
  {
    id: 'cto',
    label: resolveRolePerspectiveLabel(ROLE_PERSPECTIVE_LABEL_KEY.CTO),
    focusTag: 'Sovereign Economics · Zero Vendor Lock',
    headline: 'Sovereign Cloud-Agnostic Architecture Without SaaS Lock-In or NAT Bloat',
    bullets: [
      '<strong>Zero External PaaS & Zero NAT Gateways:</strong> Runs across private origin gates, edge CDNs, or air-gapped NGINX from one vendor-neutral SpaHostingSpec.',
      '<strong>Automated Supply-Chain Governance:</strong> Pinned engineering-rfcs@v2.29 (71 rules) enforces strict TS, zero wildcard IAM, and polyglot C++/Python/C# safety via SARIF 2.1.0.',
      '<strong>Predictable Low-Maintenance Stack:</strong> Zero external charting or framework runtime dependencies keeps CVE surface minimal for long-lived defense programs.',
      '<strong>Multi-Surface Reuse:</strong> The exact same runtime-base-path, deploy-cli, and governance packages serve Healthcare, Defense, Fintech, and Bio-Imaging portals identically.',
    ],
    metrics: [
      {
        label: 'NAT Gateway Spend',
        value: '$0 / mo',
        delta: 'Eliminates $64+/mo idle VPC router floor',
      },
      {
        label: 'Runtime Deps',
        value: '1 Micro-Pkg',
        delta: '@build-once-spa/runtime-base-path only',
      },
      { label: 'ATO Hash Drift', value: '0%', delta: 'Single signed SHA from dev to SCIF' },
    ],
  },
  {
    id: 'founder-ceo',
    label: resolveRolePerspectiveLabel(ROLE_PERSPECTIVE_LABEL_KEY.FOUNDER_CEO),
    focusTag: 'GovTech Readiness · SBIR / ATO Speed',
    headline: 'Demo Air-Gapped & Sovereign Readiness in Live Buyer Meetings Without Months of Re-Engineering',
    bullets: [
      '<strong>Shorten ATO & Authority-to-Test Cycles:</strong> Delivering one signed SHA artifact across NIPR, IL4/5, and SCIF removes a primary bottleneck in defense software procurement.',
      '<strong>Zero External Vendor Exposure:</strong> Eliminates foreign/third-party CDN and PaaS sub-processors from your System Security Plan (SSP) on day one.',
      '<strong>Portable Field Demos:</strong> Boot the exact production bundle directly from an encrypted USB via file:// in disconnected customer conference rooms.',
      '<strong>Capital-Efficient Multi-Program Scaling:</strong> Reuse one audited platform foundation across commercial and federal contracts instead of maintaining forked stacks.',
    ],
    metrics: [
      {
        label: 'SSP Sub-Processors',
        value: '0 External',
        delta: 'Pure sovereign cloud / air-gapped artifact',
      },
      {
        label: 'Offline Demo Boot',
        value: 'file:// USB',
        delta: 'Zero Wi-Fi or SaaS required in briefings',
      },
      {
        label: 'Codebase Forking',
        value: '0 Forks',
        delta: 'Same artifact across commercial & sovereign',
      },
    ],
  },
  {
    id: 'academic-researcher',
    label: resolveRolePerspectiveLabel(ROLE_PERSPECTIVE_LABEL_KEY.ACADEMIC_RESEARCHER),
    focusTag: 'Supply-Chain Determinism · Zero Egress',
    headline: 'Verifiable Low-to-High Artifact Invariance & Deterministic Sensor Rendering',
    bullets: [
      '<strong>Environment-Invariant Relocation:</strong> Proves a single static web graph can resolve relative assets across arbitrary mount prefixes and non-HTTP file:// schemes deterministically.',
      '<strong>Zero-Side-Effect Air-Gap Closure:</strong> Guarantees transitive dependency closure with zero dynamic CDN fetches, verified via live network interception.',
      '<strong>Deterministic Telemetry Simulation:</strong> Generates reproducible 24fps EO/IR frames and KLV-style telemetry coordinates purely as pure functions of time t.',
      '<strong>Polyglot Static Verification:</strong> Integrates C++ (`clang-tidy`/`cppcheck`), C#, Python, and TS analyzers into one unified SARIF 2.1.0 compliance lattice.',
    ],
    metrics: [
      {
        label: 'Network Closure',
        value: '0 Egress',
        delta: 'Strict transitive offline self-containment',
      },
      {
        label: 'Frame Determinism',
        value: 'f(t) Pure',
        delta: 'Reproducible frame stepping at 24fps',
      },
      {
        label: 'Polyglot SARIF',
        value: 'SARIF 2.1.0',
        delta: 'Ingests clang-tidy, mypy, roslyn & eslint',
      },
    ],
  },
];
