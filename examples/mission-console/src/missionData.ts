/** Target defense/aerospace network enclave simulated with zero artifact rebuilds. */
export interface EnclaveTargetProfile {
  id: string;
  stepNum: number;
  label: string;
  protocol: 'https:' | 'file:';
  pathname: string;
  classificationTier: string;
  edgeArchitecture: string;
  standardSpaFailure: string;
  buildOnceProof: string;
  previewGate: boolean;
}

/** Quantified aerospace/defense before-vs-after cost & schedule pain-point row. */
export interface DefenseCostRow {
  painPoint: string;
  beforeCost: string;
  afterSolution: string;
  annualSavings: string;
}

/** Flight-test / FMV source tabs supporting offline synthetic EO/IR, FLIR thermal, and local files. */
export interface FmvSourceTab {
  id: 'eo-daylight' | 'flir-thermal' | 'local-file';
  label: string;
  sensorNote: string;
}

/** Synthetic flight-test clip duration (seconds) and playback frame rate. */
export const FMV_DURATION_SEC = 120;
export const FMV_FPS = 24;
export const FMV_FRAME_STEP_SEC = 1 / FMV_FPS;

/** Computes avoided rebuilds and blended engineering/ATO-review savings from the ROI sliders. */
export function computeDefenseRoi(calcEnclaves: number, calcReleasesPerMonth: number): {
  readonly avoidedRebuildsYr: number;
  readonly savedHoursYr: number;
  readonly savedDollarsYr: number;
} {
  const avoidedRebuildsYr = Math.max(1, calcEnclaves - 1) * calcReleasesPerMonth * 12;
  const savedHoursYr = Math.round(avoidedRebuildsYr * 1.4);
  return { avoidedRebuildsYr, savedHoursYr, savedDollarsYr: savedHoursYr * 135 };
}

/** Synthesizes deterministic flight-test telemetry values synchronized to playback time. */
export function computeTelemetryAtTime(timeSec: number): {
  altitudeFt: number;
  airspeedKts: number;
  pitchDeg: string;
  rollDeg: string;
  frameNum: number;
} {
  const t = Math.max(0, Number(timeSec) || 0);

  return {
    altitudeFt: Math.round(28400 + Math.sin(t * 0.35) * 420 + t * 8),
    airspeedKts: Math.round(412 + Math.cos(t * 0.5) * 14),
    pitchDeg: (2.4 + Math.sin(t * 0.6) * 1.8).toFixed(1),
    rollDeg: (Math.sin(t * 0.4) * 11.5).toFixed(1),
    frameNum: Math.floor(t * FMV_FPS),
  };
}

export const ENCLAVE_PROFILES: ReadonlyArray<EnclaveTargetProfile> = Object.freeze([
  {
    id: 'nipr-dev',
    stepNum: 1,
    label: '1. Unclassified Dev (NIPR)',
    protocol: 'https:',
    pathname: '/dev-nipr/flight-test/console',
    classificationTier: 'IL2 · Single CI Build Origin',
    edgeArchitecture: 'Build ONCE -> stamp version.json SHA-256 -> pass IaC policy & RFC gates',
    standardSpaFailure: 'GET /assets/app.js -> 404 Not Found under /dev-nipr/ unless CI rebuilds with PUBLIC_URL=/dev-nipr',
    buildOnceProof: 'Runtime detects /dev-nipr/flight-test -> loads /dev-nipr/assets/mission-console.<sha>.js (200 OK)',
    previewGate: false,
  },
  {
    id: 'govcloud-stg',
    stepNum: 2,
    label: '2. Sovereign PR Preview (IL4/5)',
    protocol: 'https:',
    pathname: '/govcloud/previews/pr-208/console',
    classificationTier: 'Sovereign Cloud Private Origin Gate + Edge Function (IL4/5)',
    edgeArchitecture: 'Same artifact SHA · ?preview_token HttpOnly cookie gate · 14d prefix auto-expiry · 0 NAT Gateways',
    standardSpaFailure: 'Every PR needs its own storage bucket / CDN dist or full rebuild -> $2K–$4K/mo idle staging queue',
    buildOnceProof: 'Same SHA mounts at /govcloud/previews/pr-208/ behind HTTP 403 -> ?preview_token cookie gate (200 OK)',
    previewGate: true,
  },
  {
    id: 'airgap-scif',
    stepNum: 3,
    label: '3. Air-Gapped High-Side (SCIF)',
    protocol: 'https:',
    pathname: '/scif-enclave/ops-v4/console',
    classificationTier: 'Disconnected LAN · Cross-Domain Transfer',
    edgeArchitecture: 'Zero rebuild on high side · Preserves low-side SHA-256 ATO provenance · 0 external CDN calls',
    standardSpaFailure: 'High-side reverse proxy mounts at /scif-enclave/ops-v4/ -> forces high-side rebuild -> invalidates ATO hash',
    buildOnceProof: 'Exact same approved tarball runs untouched under /scif-enclave/ops-v4/ — SHA-256 matches 100%',
    previewGate: false,
  },
  {
    id: 'test-stand-file',
    stepNum: 4,
    label: '4. Offline Lab Test-Stand (file://)',
    protocol: 'file:',
    pathname: '/opt/ground-station/mission-console/index.html',
    classificationTier: 'Local Hardware Rig / Ruggedized Laptop',
    edgeArchitecture: 'Automatic ./ relative asset fallback & hash routing · Works 100% disconnected',
    standardSpaFailure: 'file:///assets/app.js -> ERR_FILE_NOT_FOUND blank white screen on disconnected flight-line laptop',
    buildOnceProof: 'Detects file: protocol -> automatically resolves ./assets/mission-console.<sha>.js (Offline OK)',
    previewGate: false,
  },
]);

export const FMV_SOURCE_TABS: ReadonlyArray<FmvSourceTab> = Object.freeze([
  {
    id: 'eo-daylight',
    label: 'EO Daylight Gimbal (Offline 24fps)',
    sensorNote: 'Synthetic EO-HD Flight-Test Feed · 0 External Network Calls · Frame-Accurate HUD',
  },
  {
    id: 'flir-thermal',
    label: 'FLIR Thermal IR (Offline 24fps)',
    sensorNote: 'Synthetic WHOT Thermal Sensor Feed · Synchronized Pitch/Roll/Target Track',
  },
  {
    id: 'local-file',
    label: 'Local Flight-Test Video (.mp4/.webm/.mkv)',
    sensorNote: 'Native HTML5 <video> (0 iframes) · 100% Client-Side Disk Playback (Zero Upload)',
  },
]);

export const DEFENSE_COST_ROWS: ReadonlyArray<DefenseCostRow> = Object.freeze([
  {
    painPoint: '1. Rebuilding UIs Across Low-to-High Air-Gap Enclaves',
    beforeCost: '4–5× enclave rebuilds + repeated ATO/security re-scans (~35–45 eng-hrs/mo)',
    afterSolution: '1 immutable SHA-verified artifact resolving subpaths & file:// at runtime',
    annualSavings: '~$40K–$55K/yr eng time + faster ATO sign-off',
  },
  {
    painPoint: '2. Idle Sovereign Infra & Manual Staging Queues',
    beforeCost: 'Unnecessary NAT Gateways + edge compute + blocked shared staging ($2K–$4K/mo + 55 hrs/mo)',
    afterSolution: 'Private Origin Gate + Edge Functions + 14d preview expiry + 0 NAT Gateways',
    annualSavings: '$0–$1.50/mo cloud-agnostic floor + ~$65K+/yr team velocity',
  },
  {
    painPoint: '3. Flight-Test / FMV Video Review & Long-Lived Console Leaks',
    beforeCost: 'External player lock-in, third-party iframes, or leaky React dashboards crashing after 8h shifts',
    afterSolution: 'Zero-iframe native <video> + offline EO/IR canvas + local dropzone + deterministic teardown',
    annualSavings: '100% offline-capable · Zero DOM/listener leaks across 50+ cycles',
  },
  {
    painPoint: '4. Software Assurance, Policy Drift & Circular Dependencies',
    beforeCost: 'Manual PR compliance audits & late policy/ATO rejections (~20–24 Senior hrs/mo)',
    afterSolution: 'Offline-capable build-once-spa rfc-score + DAG cycle gate + 13 IaC policy assertions',
    annualSavings: '~$26K–$34K/yr Staff review leverage reclaimed',
  },
]);
