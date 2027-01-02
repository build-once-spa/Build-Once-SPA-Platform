/** Typed copy keys for shared console topbar and mobile navigation drawer chrome. */
export const SHELL_NAV_LABEL_KEY = /*#__PURE__*/ Object.freeze({
  SKIP_TO_MAIN: 'shell.skipToMain',
  PRIMARY_NAV_ARIA: 'shell.primaryNavAria',
  OPEN_MENU_ARIA: 'shell.openMenuAria',
  DRAWER_TITLE: 'shell.drawerTitle',
  DRAWER_ARIA: 'shell.drawerAria',
  CLOSE_MENU_ARIA: 'shell.closeMenuAria',
  MOBILE_NAV_ARIA: 'shell.mobileNavAria',
} as const);

/** Union of valid shared shell navigation copy keys. */
export type ShellNavLabelKey = (typeof SHELL_NAV_LABEL_KEY)[keyof typeof SHELL_NAV_LABEL_KEY];

/** Optional translator callback for localizing shared shell navigation labels. */
export type ShellNavTranslator = (key: ShellNavLabelKey) => string;

/** Default English copy catalog for shared console navigation chrome. */
export const DEFAULT_SHELL_NAV_LABELS: Readonly<Record<ShellNavLabelKey, string>> = /*#__PURE__*/ Object.freeze({
  [SHELL_NAV_LABEL_KEY.SKIP_TO_MAIN]: 'Skip to main content',
  [SHELL_NAV_LABEL_KEY.PRIMARY_NAV_ARIA]: 'Primary Console Navigation',
  [SHELL_NAV_LABEL_KEY.OPEN_MENU_ARIA]: 'Open navigation menu',
  [SHELL_NAV_LABEL_KEY.DRAWER_TITLE]: 'Navigation',
  [SHELL_NAV_LABEL_KEY.DRAWER_ARIA]: 'Console Navigation',
  [SHELL_NAV_LABEL_KEY.CLOSE_MENU_ARIA]: 'Close navigation menu',
  [SHELL_NAV_LABEL_KEY.MOBILE_NAV_ARIA]: 'Mobile Console Navigation',
});

const SHELL_NAV_KEY_SET: ReadonlySet<string> = new Set<string>(Object.values(SHELL_NAV_LABEL_KEY));

/** Type guard verifying whether an arbitrary value is a known ShellNavLabelKey. */
export const isShellNavLabelKey = (value: unknown): value is ShellNavLabelKey => {
  return typeof value === 'string' && SHELL_NAV_KEY_SET.has(value);
};

/** Resolves a shell navigation label via optional translator `t`, falling back to English defaults. */
export const resolveShellNavLabel = (key: ShellNavLabelKey, t?: ShellNavTranslator): string => {
  return t?.(key) ?? DEFAULT_SHELL_NAV_LABELS[key];
};
