/** Frozen copy catalog for Mission Console enclave matrix and ROI sections. */
const MISSION_LABELS = /*#__PURE__*/ Object.freeze({
  'mission.inspectEnclaveBtn': 'Isolate &amp; Inspect Enclave →',
  'mission.roiSectionAria': 'Defense Before vs After Cost Breakdown',
  'mission.roiHeading': '3. Interactive Enclave ROI Calculator &amp; Cost Breakdown',
  'mission.architectLink': 'Bradley Awodu (Staff Software Engineer) ↗',
  'mission.platformRepoLink': 'Build-Once-SPA-Platform (MIT) ↗',
  'mission.securityPlaneLink': 'Provider-Agnostic Zero-Trust Security Plane ↗',
} as const);

type MissionLabelKey = keyof typeof MISSION_LABELS;
type MissionTranslator = (key: MissionLabelKey) => string;

/** Resolves a Mission Console label via optional translator `t`, falling back to defaults. */
export const resolveMissionLabel = (key: MissionLabelKey, t?: MissionTranslator): string => {
  return t?.(key) ?? MISSION_LABELS[key];
};
