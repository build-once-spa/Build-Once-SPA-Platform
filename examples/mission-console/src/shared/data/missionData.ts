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
export const computeDefenseRoi = (calcEnclaves: number, calcReleasesPerMonth: number): {
  readonly avoidedRebuildsYr: number;
  readonly savedHoursYr: number;
  readonly savedDollarsYr: number;
} => {
  const avoidedRebuildsYr = Math.max(1, calcEnclaves - 1) * calcReleasesPerMonth * 12;
  const savedHoursYr = Math.round(avoidedRebuildsYr * 1.4);
  return { avoidedRebuildsYr, savedHoursYr, savedDollarsYr: savedHoursYr * 135 };
};

/** Synthesizes deterministic flight-test telemetry values synchronized to playback time. */
export const computeTelemetryAtTime = (timeSec: number): {
  altitudeFt: number;
  airspeedKts: number;
  pitchDeg: string;
  rollDeg: string;
  frameNum: number;
} => {
  const t = Math.max(0, Number(timeSec) || 0);

  return {
    altitudeFt: Math.round(28400 + Math.sin(t * 0.35) * 420 + t * 8),
    airspeedKts: Math.round(412 + Math.cos(t * 0.5) * 14),
    pitchDeg: (2.4 + Math.sin(t * 0.6) * 1.8).toFixed(1),
    rollDeg: (Math.sin(t * 0.4) * 11.5).toFixed(1),
    frameNum: Math.floor(t * FMV_FPS),
  };
};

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
