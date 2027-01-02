/** Typed copy keys for Clinical Portal topbar, subpath proof, and cost model sections. */
export const PORTAL_LABEL_KEY = /*#__PURE__*/ Object.freeze({
  BRAND_TITLE: 'portal.brandTitle',
  SUBPATH_SECTION_ARIA: 'portal.subpathSectionAria',
  RERUN_PROBE_BTN: 'portal.rerunProbeBtn',
  ENVIRONMENTS_TABLIST_ARIA: 'portal.environmentsTablistAria',
  UNLOCK_PREVIEW_BTN: 'portal.unlockPreviewBtn',
  LOCK_PREVIEW_BTN: 'portal.lockPreviewBtn',
  PROBE_FAIL_TITLE: 'portal.probeFailTitle',
  PROBE_PASS_TITLE: 'portal.probePassTitle',
  COST_SECTION_ARIA: 'portal.costSectionAria',
  NAV_SUBPATH: 'portal.navSubpath',
  NAV_ABAC: 'portal.navAbac',
  NAV_COST: 'portal.navCost',
  NAV_ROLES: 'portal.navRoles',
  NAV_DEFENSE: 'portal.navDefense',
  NAV_FINANCE: 'portal.navFinance',
  NAV_BIO: 'portal.navBio',
  DRAWER_SUBPATH: 'portal.drawerSubpath',
  DRAWER_ABAC: 'portal.drawerAbac',
  DRAWER_COST: 'portal.drawerCost',
  DRAWER_ROLES: 'portal.drawerRoles',
  DRAWER_DEFENSE: 'portal.drawerDefense',
  DRAWER_FINANCE: 'portal.drawerFinance',
  DRAWER_BIO: 'portal.drawerBio',
  SUBPATH_HEADING: 'portal.subpathHeading',
  COST_HEADING: 'portal.costHeading',
  SOURCE_REPO_LINK: 'portal.sourceRepoLink',
  ARCHITECT_LINK: 'portal.architectLink',
} as const);

/** Union of valid Clinical Portal copy keys. */
export type PortalLabelKey = (typeof PORTAL_LABEL_KEY)[keyof typeof PORTAL_LABEL_KEY];

/** Optional translator callback for localizing Clinical Portal labels. */
export type PortalTranslator = (key: PortalLabelKey) => string;

/** Default English copy catalog for Clinical Portal sections. */
export const DEFAULT_PORTAL_LABELS: Readonly<Record<PortalLabelKey, string>> = /*#__PURE__*/ Object.freeze({
  [PORTAL_LABEL_KEY.BRAND_TITLE]: 'Build-Once Clinical Portal',
  [PORTAL_LABEL_KEY.SUBPATH_SECTION_ARIA]: 'Multi-Institution Mount Switcher',
  [PORTAL_LABEL_KEY.RERUN_PROBE_BTN]: 'Re-Run Live fetch() + SHA-256 Check',
  [PORTAL_LABEL_KEY.ENVIRONMENTS_TABLIST_ARIA]: 'Institutional Environments',
  [PORTAL_LABEL_KEY.UNLOCK_PREVIEW_BTN]: 'Simulate ?preview_token=clinical-qa-2026 (302 Cookie)',
  [PORTAL_LABEL_KEY.LOCK_PREVIEW_BTN]: 'Revoke Cookie (Re-Test 403)',
  [PORTAL_LABEL_KEY.PROBE_FAIL_TITLE]: 'Live Browser Probe: Standard Hardcoded SPA',
  [PORTAL_LABEL_KEY.PROBE_PASS_TITLE]: 'Live Browser Probe: Build-Once-SPA Runtime',
  [PORTAL_LABEL_KEY.COST_SECTION_ARIA]: 'Private Cloud Cost Calculator',
  [PORTAL_LABEL_KEY.NAV_SUBPATH]: 'Subpath',
  [PORTAL_LABEL_KEY.NAV_ABAC]: 'IAM ABAC',
  [PORTAL_LABEL_KEY.NAV_COST]: 'Cost',
  [PORTAL_LABEL_KEY.NAV_ROLES]: 'Roles',
  [PORTAL_LABEL_KEY.NAV_DEFENSE]: 'Defense ↗',
  [PORTAL_LABEL_KEY.NAV_FINANCE]: 'Finance ↗',
  [PORTAL_LABEL_KEY.NAV_BIO]: 'Bio ↗',
  [PORTAL_LABEL_KEY.DRAWER_SUBPATH]: 'Subpath Proof',
  [PORTAL_LABEL_KEY.DRAWER_ABAC]: 'IAM ABAC Simulator',
  [PORTAL_LABEL_KEY.DRAWER_COST]: 'Private Cloud Cost Model',
  [PORTAL_LABEL_KEY.DRAWER_ROLES]: 'Role Perspectives',
  [PORTAL_LABEL_KEY.DRAWER_DEFENSE]: 'Defense FMV Console ↗',
  [PORTAL_LABEL_KEY.DRAWER_FINANCE]: 'Finance PnL Explorer ↗',
  [PORTAL_LABEL_KEY.DRAWER_BIO]: 'Bio-Imaging &amp; DNA Lab ↗',
  [PORTAL_LABEL_KEY.SUBPATH_HEADING]: '1. Live Browser Subpath Routing &amp; Real fetch() SHA-256 Proof',
  [PORTAL_LABEL_KEY.COST_HEADING]: '3. Interactive Private Cloud Edge vs. Enterprise PaaS + HIPAA BAA Cost Calculator',
  [PORTAL_LABEL_KEY.SOURCE_REPO_LINK]: 'Build-Once-SPA-Platform ↗',
  [PORTAL_LABEL_KEY.ARCHITECT_LINK]: 'Bradley Awodu ↗',
});

const PORTAL_KEY_SET: ReadonlySet<string> = new Set<string>(Object.values(PORTAL_LABEL_KEY));

/** Type guard verifying whether an arbitrary value is a known PortalLabelKey. */
export const isPortalLabelKey = (value: unknown): value is PortalLabelKey => {
  return typeof value === 'string' && PORTAL_KEY_SET.has(value);
};

/** Resolves a Clinical Portal label via optional translator `t`, falling back to defaults. */
export const resolvePortalLabel = (key: PortalLabelKey, t?: PortalTranslator): string => {
  return t?.(key) ?? DEFAULT_PORTAL_LABELS[key];
};
