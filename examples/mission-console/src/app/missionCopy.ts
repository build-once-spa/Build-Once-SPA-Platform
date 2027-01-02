/** Typed copy keys for Mission Console shell topbar and enclave promotion sections. */
export const MISSION_SHELL_LABEL_KEY = /*#__PURE__*/ Object.freeze({
  BRAND_TITLE: 'mission.brandTitle',
  ENCLAVE_SECTION_ARIA: 'mission.enclaveSectionAria',
  ENCLAVE_VIEW_TABLIST_ARIA: 'mission.enclaveViewTablistAria',
  ENCLAVE_VIEW_SKY_HIGH: 'mission.enclaveViewSkyHigh',
  ENCLAVE_VIEW_SINGLE: 'mission.enclaveViewSingle',
  AUDIT_ALL_BTN: 'mission.auditAllBtn',
  PROMOTE_NEXT_BTN: 'mission.promoteNextBtn',
  PROBE_BOUNDARY_BTN: 'mission.probeBoundaryBtn',
  ENCLAVE_STAGES_TABLIST_ARIA: 'mission.enclaveStagesTablistAria',
  UNLOCK_GOV_BTN: 'mission.unlockGovBtn',
  PROBE_FAIL_TITLE: 'mission.probeFailTitle',
  PROBE_PASS_TITLE: 'mission.probePassTitle',
} as const);

/** Union of valid Mission Console shell copy keys. */
export type MissionShellLabelKey = (typeof MISSION_SHELL_LABEL_KEY)[keyof typeof MISSION_SHELL_LABEL_KEY];

/** Optional translator callback for localizing Mission Console shell copy. */
export type MissionShellTranslator = (key: MissionShellLabelKey) => string;

/** Default English copy catalog for Mission Console shell chrome and enclave controls. */
export const DEFAULT_MISSION_SHELL_LABELS: Readonly<Record<MissionShellLabelKey, string>> = /*#__PURE__*/ Object.freeze({
  [MISSION_SHELL_LABEL_KEY.BRAND_TITLE]: 'Sovereign Enclave &amp; FMV',
  [MISSION_SHELL_LABEL_KEY.ENCLAVE_SECTION_ARIA]: 'Air-Gapped Low-to-High Enclave Promotion',
  [MISSION_SHELL_LABEL_KEY.ENCLAVE_VIEW_TABLIST_ARIA]: 'Enclave View Mode',
  [MISSION_SHELL_LABEL_KEY.ENCLAVE_VIEW_SKY_HIGH]: 'Sky-High All-Enclave Matrix (4)',
  [MISSION_SHELL_LABEL_KEY.ENCLAVE_VIEW_SINGLE]: 'Single-Enclave Boundary Inspector',
  [MISSION_SHELL_LABEL_KEY.AUDIT_ALL_BTN]: 'Verify All 4 Enclave Boundaries (Zero-Rebuild Audit)',
  [MISSION_SHELL_LABEL_KEY.PROMOTE_NEXT_BTN]: 'Promote Same SHA to Next Enclave →',
  [MISSION_SHELL_LABEL_KEY.PROBE_BOUNDARY_BTN]: 'Probe Active Enclave Security Boundary',
  [MISSION_SHELL_LABEL_KEY.ENCLAVE_STAGES_TABLIST_ARIA]: 'Enclave Promotion Stages',
  [MISSION_SHELL_LABEL_KEY.UNLOCK_GOV_BTN]: 'Simulate ?preview_token (302 HttpOnly Cookie)',
  [MISSION_SHELL_LABEL_KEY.PROBE_FAIL_TITLE]: 'Live Browser Probe: Standard Hardcoded SPA',
  [MISSION_SHELL_LABEL_KEY.PROBE_PASS_TITLE]: 'Live Browser Probe: Build-Once-SPA (0 Rebuilds · Same SHA)',
});

const MISSION_SHELL_KEY_SET: ReadonlySet<string> = new Set<string>(Object.values(MISSION_SHELL_LABEL_KEY));

/** Type guard verifying whether an arbitrary value is a known MissionShellLabelKey. */
export const isMissionShellLabelKey = (value: unknown): value is MissionShellLabelKey => {
  return typeof value === 'string' && MISSION_SHELL_KEY_SET.has(value);
};

/** Resolves a Mission Console shell label via optional translator `t`, falling back to defaults. */
export const resolveMissionShellLabel = (
  key: MissionShellLabelKey,
  t?: MissionShellTranslator,
): string => {
  return t?.(key) ?? DEFAULT_MISSION_SHELL_LABELS[key];
};
