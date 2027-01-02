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
  'portal.navSubpath',
  'portal.navAbac',
  'portal.navCost',
  'portal.navRoles',
  'portal.navDefense',
  'portal.navFinance',
  'portal.navBio',
  'portal.drawerSubpath',
  'portal.drawerAbac',
  'portal.drawerCost',
  'portal.drawerRoles',
  'portal.drawerDefense',
  'portal.drawerFinance',
  'portal.drawerBio',
  'portal.subpathHeading',
  'portal.costHeading',
  'portal.sourceRepoLink',
  'portal.architectLink',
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
  'portal.navSubpath': 'Subpath',
  'portal.navAbac': 'IAM ABAC',
  'portal.navCost': 'Cost',
  'portal.navRoles': 'Roles',
  'portal.navDefense': 'Defense ↗',
  'portal.navFinance': 'Finance ↗',
  'portal.navBio': 'Bio ↗',
  'portal.drawerSubpath': 'Subpath Proof',
  'portal.drawerAbac': 'IAM ABAC Simulator',
  'portal.drawerCost': 'Private Cloud Cost Model',
  'portal.drawerRoles': 'Role Perspectives',
  'portal.drawerDefense': 'Defense FMV Console ↗',
  'portal.drawerFinance': 'Finance PnL Explorer ↗',
  'portal.drawerBio': 'Bio-Imaging &amp; DNA Lab ↗',
  'portal.subpathHeading': '1. Live Browser Subpath Routing &amp; Real fetch() SHA-256 Proof',
  'portal.costHeading': '3. Interactive Private Cloud Edge vs. Enterprise PaaS + HIPAA BAA Cost Calculator',
  'portal.sourceRepoLink': 'Build-Once-SPA-Platform ↗',
  'portal.architectLink': 'Bradley Awodu ↗',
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
