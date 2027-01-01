/** Typed copy keys for Mission Console shell topbar and enclave promotion sections. */
export const MISSION_SHELL_LABEL_KEYS = [
  'mission.brandTitle',
  'mission.enclaveSectionAria',
  'mission.enclaveViewTablistAria',
  'mission.enclaveViewSkyHigh',
  'mission.enclaveViewSingle',
  'mission.auditAllBtn',
  'mission.promoteNextBtn',
  'mission.probeBoundaryBtn',
  'mission.enclaveStagesTablistAria',
  'mission.unlockGovBtn',
  'mission.probeFailTitle',
  'mission.probePassTitle',
] as const;

/** Union of valid Mission Console shell copy keys. */
export type MissionShellLabelKey = (typeof MISSION_SHELL_LABEL_KEYS)[number];

/** Optional translator callback for localizing Mission Console shell copy. */
export type MissionShellTranslator = (key: MissionShellLabelKey) => string;

/** Default English copy catalog for Mission Console shell chrome and enclave controls. */
export const DEFAULT_MISSION_SHELL_LABELS: Readonly<Record<MissionShellLabelKey, string>> = Object.freeze({
  'mission.brandTitle': 'Sovereign Enclave &amp; FMV',
  'mission.enclaveSectionAria': 'Air-Gapped Low-to-High Enclave Promotion',
  'mission.enclaveViewTablistAria': 'Enclave View Mode',
  'mission.enclaveViewSkyHigh': 'Sky-High All-Enclave Matrix (4)',
  'mission.enclaveViewSingle': 'Single-Enclave Boundary Inspector',
  'mission.auditAllBtn': 'Verify All 4 Enclave Boundaries (Zero-Rebuild Audit)',
  'mission.promoteNextBtn': 'Promote Same SHA to Next Enclave →',
  'mission.probeBoundaryBtn': 'Probe Active Enclave Security Boundary',
  'mission.enclaveStagesTablistAria': 'Enclave Promotion Stages',
  'mission.unlockGovBtn': 'Simulate ?preview_token (302 HttpOnly Cookie)',
  'mission.probeFailTitle': 'Live Browser Probe: Standard Hardcoded SPA',
  'mission.probePassTitle': 'Live Browser Probe: Build-Once-SPA (0 Rebuilds · Same SHA)',
});

const MISSION_SHELL_KEY_SET: ReadonlySet<string> = new Set(MISSION_SHELL_LABEL_KEYS);

/** Type guard verifying whether an arbitrary string is a known MissionShellLabelKey. */
export const isMissionShellLabelKey = (value: string): value is MissionShellLabelKey => {
  return MISSION_SHELL_KEY_SET.has(value);
};

/** Resolves a Mission Console shell label via optional translator `t`, falling back to defaults. */
export const resolveMissionShellLabel = (
  key: MissionShellLabelKey,
  t?: MissionShellTranslator,
): string => {
  return t?.(key) ?? DEFAULT_MISSION_SHELL_LABELS[key];
};
