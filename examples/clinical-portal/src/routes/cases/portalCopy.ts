/** Typed copy keys for Clinical Portal topbar, subpath proof, and cost model sections. */
export const PORTAL_LABEL_KEYS = [
  'portal.brandTitle',
  'portal.subpathSectionAria',
  'portal.rerunProbeBtn',
  'portal.environmentsTablistAria',
  'portal.unlockPreviewBtn',
  'portal.lockPreviewBtn',
  'portal.probeFailTitle',
  'portal.probePassTitle',
  'portal.costSectionAria',
] as const;

/** Union of valid Clinical Portal copy keys. */
export type PortalLabelKey = (typeof PORTAL_LABEL_KEYS)[number];

/** Optional translator callback for localizing Clinical Portal labels. */
export type PortalTranslator = (key: PortalLabelKey) => string;

/** Default English copy catalog for Clinical Portal sections. */
export const DEFAULT_PORTAL_LABELS: Readonly<Record<PortalLabelKey, string>> = Object.freeze({
  'portal.brandTitle': 'Build-Once Clinical Portal',
  'portal.subpathSectionAria': 'Multi-Institution Mount Switcher',
  'portal.rerunProbeBtn': 'Re-Run Live fetch() + SHA-256 Check',
  'portal.environmentsTablistAria': 'Institutional Environments',
  'portal.unlockPreviewBtn': 'Simulate ?preview_token=clinical-qa-2026 (302 Cookie)',
  'portal.lockPreviewBtn': 'Revoke Cookie (Re-Test 403)',
  'portal.probeFailTitle': 'Live Browser Probe: Standard Hardcoded SPA',
  'portal.probePassTitle': 'Live Browser Probe: Build-Once-SPA Runtime',
  'portal.costSectionAria': 'Private Cloud Cost Calculator',
});

const PORTAL_KEY_SET: ReadonlySet<string> = new Set(PORTAL_LABEL_KEYS);

/** Type guard verifying whether an arbitrary string is a known PortalLabelKey. */
export const isPortalLabelKey = (value: string): value is PortalLabelKey => {
  return PORTAL_KEY_SET.has(value);
};

/** Resolves a Clinical Portal label via optional translator `t`, falling back to defaults. */
export const resolvePortalLabel = (key: PortalLabelKey, t?: PortalTranslator): string => {
  return t?.(key) ?? DEFAULT_PORTAL_LABELS[key];
};
