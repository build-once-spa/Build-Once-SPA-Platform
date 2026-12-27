import type { DefenseCostRow, FmvSourceTab } from './missionData.ts';

/** Flight-test / FMV source tabs supporting offline synthetic EO/IR, FLIR thermal, and local files. */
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

/** Quantified aerospace/defense before-vs-after pain-point matrix. */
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
