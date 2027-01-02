import type { RolePerspectiveTab } from '../layout-dogfood/index.ts';
import { ROLE_PERSPECTIVE_LABEL_KEY, resolveRolePerspectiveLabel } from './presetsCopy.ts';

/** Domain-tailored 6-role deep-dive perspectives for the Air-Gapped GovCloud & Defense FMV Console. */
export const DEFENSE_PERSPECTIVES: ReadonlyArray<RolePerspectiveTab> = [
  {
    id: 'designer',
    label: resolveRolePerspectiveLabel(ROLE_PERSPECTIVE_LABEL_KEY.DESIGNER),
    focusTag: 'Tactical Ergonomics · Offline HUD',
    headline: 'Glanceable Tactical Telemetry & Low-Glare Darkroom Video Ergonomics',
    bullets: [
      '<strong>Zero-Iframe Offline EO/IR Console:</strong> Native 24fps Daylight & FLIR thermal sensor canvas + local MP4/WebM inspection with frame-accurate –1/+1 stepping.',
      '<strong>High-Contrast Monochrome Chrome:</strong> Zero distracting emojis; 1.75px crisp SVG transport icons, tabular-nums coordinates, and prefers-reduced-motion respect.',
      '<strong>Multi-Surface Responsive Matrix:</strong> Adapts deterministically from 10-foot operations wall (tv-10ft 48px targets) down to field tablet (768px) and handheld (390px).',
      '<strong>Guided Tour + Plain-English Glossary:</strong> Translates NIPR, IL4/5, SCIF, ATO, and EO/IR via interactive quest prompts and native tooltips so reviewers onboard in seconds.',
    ],
    metrics: [
      { label: 'Sensor Frame Step', value: '±1 Frame', delta: 'Deterministic 24fps canvas & local file seek' },
      { label: 'Hit-Target Floor', value: '40–48 px', delta: 'Desktop 40px · Mobile 44px · 10ft TV 48px' },
      { label: 'External Iframes', value: '0 Embeds', delta: '100% self-contained darkroom/SCIF safe' },
    ],
  },
  {
    id: 'staff',
    label: resolveRolePerspectiveLabel(ROLE_PERSPECTIVE_LABEL_KEY.STAFF),
    focusTag: 'Low-to-High ATO · file:// Parity',
    headline: 'One Cryptographic SHA Promoted From NIPR → Sovereign IL4/5 → SCIF → file:// Rig',
    bullets: [
      '<strong>Zero High-Side Rebuilds:</strong> Runtime base-path detection handles HTTPS subpaths (/govcloud/previews/pr-142/), SCIF mounts, and air-gapped file:// relative ./ resolution cleanly.',
      '<strong>Preserved ATO Hash Chain:</strong> The exact SHA-256 verified on NIPR ships bit-for-bit into Sovereign IL4/5 and SCIF—eliminating re-accreditation drift.',
      '<strong>Zero External Egress & Zero NAT:</strong> No SaaS CDNs, no Google Fonts, no external JS trackers—passes strict air-gap network capture audits out of the box.',
      '<strong>Hardened Client Invariants:</strong> Guarded keyboard shortcuts (ignoring inputs/IME), clean requestAnimationFrame teardown, and automated CDP box-containment E2E gates.',
    ],
    metrics: [
      { label: 'High-Side Rebuilds', value: '0 Rebuilds', delta: '1 immutable SHA across all 4 enclave tiers' },
      { label: 'External Egress', value: '0 Bytes', delta: 'Verified zero third-party network calls' },
      { label: 'Legacy/Offline Boot', value: 'file:// Ready', delta: 'Relative ./ assets + #/ hash routing' },
    ],
  },
  {
    id: 'em-pm',
    label: resolveRolePerspectiveLabel(ROLE_PERSPECTIVE_LABEL_KEY.EM_PM),
    focusTag: 'ATO Velocity · 4-Enclave Audit',
    headline: 'Cut Enclave Promotion Friction & Ship Verifiable Mission Evidence Faster',
    bullets: [
      '<strong>1-Click 4-Enclave Boundary Audit:</strong> Program leads verify NIPR, Sovereign HTTP 403 preview gate, SCIF 0-egress, and offline file:// parity in one plain-English scorecard.',
      '<strong>Reproducible Anomaly Tagging:</strong> Flight-test operators drop frame-accurate timestamped anomaly markers and export structured JSON without backend dependencies.',
      '<strong>Eliminate Rebuild Triage Loops:</strong> Ends "worked on NIPR, broke on IL5" regressions caused by diverging environment-specific bundler flags.',
      '<strong>Interactive Enclave ROI Modeling:</strong> Transparent sliders show exact engineering hours saved per enclave and monthly release cadence.',
    ],
    metrics: [
      { label: 'Enclave Audits', value: '4 / 4 Live', delta: 'NIPR · Sovereign IL4/5 · SCIF · file:// rig' },
      { label: 'Release Rework', value: '–34 hrs/mo', delta: 'Zero per-enclave rebuild drift debugging' },
      { label: 'Export Fidelity', value: 'JSON + SHA', delta: 'Timestamped flight-test anomaly ledger' },
    ],
  },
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
      { label: 'NAT Gateway Spend', value: '$0 / mo', delta: 'Eliminates $64+/mo idle VPC router floor' },
      { label: 'Runtime Deps', value: '1 Micro-Pkg', delta: '@build-once-spa/runtime-base-path only' },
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
      { label: 'SSP Sub-Processors', value: '0 External', delta: 'Pure sovereign cloud / air-gapped artifact' },
      { label: 'Offline Demo Boot', value: 'file:// USB', delta: 'Zero Wi-Fi or SaaS required in briefings' },
      { label: 'Codebase Forking', value: '0 Forks', delta: 'Same artifact across commercial & sovereign' },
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
      { label: 'Network Closure', value: '0 Egress', delta: 'Strict transitive offline self-containment' },
      { label: 'Frame Determinism', value: 'f(t) Pure', delta: 'Reproducible frame stepping at 24fps' },
      { label: 'Polyglot SARIF', value: 'SARIF 2.1.0', delta: 'Ingests clang-tidy, mypy, roslyn & eslint' },
    ],
  },
];
