import type { RolePerspectiveTab } from '../layout-dogfood/index.ts';
import { DEFENSE_EXEC_PERSPECTIVES } from './perspectivePresetsDefenseExec.ts';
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
      {
        label: 'Sensor Frame Step',
        value: '±1 Frame',
        delta: 'Deterministic 24fps canvas & local file seek',
      },
      {
        label: 'Hit-Target Floor',
        value: '40–48 px',
        delta: 'Desktop 40px · Mobile 44px · 10ft TV 48px',
      },
      {
        label: 'External Iframes',
        value: '0 Embeds',
        delta: '100% self-contained darkroom/SCIF safe',
      },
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
      {
        label: 'High-Side Rebuilds',
        value: '0 Rebuilds',
        delta: '1 immutable SHA across all 4 enclave tiers',
      },
      {
        label: 'External Egress',
        value: '0 Bytes',
        delta: 'Verified zero third-party network calls',
      },
      {
        label: 'Legacy/Offline Boot',
        value: 'file:// Ready',
        delta: 'Relative ./ assets + #/ hash routing',
      },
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
      {
        label: 'Enclave Audits',
        value: '4 / 4 Live',
        delta: 'NIPR · Sovereign IL4/5 · SCIF · file:// rig',
      },
      {
        label: 'Release Rework',
        value: '–34 hrs/mo',
        delta: 'Zero per-enclave rebuild drift debugging',
      },
      {
        label: 'Export Fidelity',
        value: 'JSON + SHA',
        delta: 'Timestamped flight-test anomaly ledger',
      },
    ],
  },
  ...DEFENSE_EXEC_PERSPECTIVES,
];
