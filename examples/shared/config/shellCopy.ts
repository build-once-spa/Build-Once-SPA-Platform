/** Typed copy keys for shared console topbar and mobile navigation drawer chrome. */
export const SHELL_NAV_LABEL_KEYS = [
  'shell.skipToMain',
  'shell.primaryNavAria',
  'shell.openMenuAria',
  'shell.drawerTitle',
  'shell.drawerAria',
  'shell.closeMenuAria',
  'shell.mobileNavAria',
] as const;

/** Union of valid shared shell navigation copy keys. */
export type ShellNavLabelKey = (typeof SHELL_NAV_LABEL_KEYS)[number];

/** Optional translator callback for localizing shared shell navigation labels. */
export type ShellNavTranslator = (key: ShellNavLabelKey) => string;

/** Default English copy catalog for shared console navigation chrome. */
export const DEFAULT_SHELL_NAV_LABELS: Readonly<Record<ShellNavLabelKey, string>> = Object.freeze({
  'shell.skipToMain': 'Skip to main content',
  'shell.primaryNavAria': 'Primary Console Navigation',
  'shell.openMenuAria': 'Open navigation menu',
  'shell.drawerTitle': 'Navigation',
  'shell.drawerAria': 'Console Navigation',
  'shell.closeMenuAria': 'Close navigation menu',
  'shell.mobileNavAria': 'Mobile Console Navigation',
});

const SHELL_NAV_KEY_SET: ReadonlySet<string> = new Set(SHELL_NAV_LABEL_KEYS);

/** Type guard verifying whether an arbitrary string is a known ShellNavLabelKey. */
export const isShellNavLabelKey = (value: string): value is ShellNavLabelKey => {
  return SHELL_NAV_KEY_SET.has(value);
};

/** Resolves a shell navigation label via optional translator `t`, falling back to English defaults. */
export const resolveShellNavLabel = (key: ShellNavLabelKey, t?: ShellNavTranslator): string => {
  return t?.(key) ?? DEFAULT_SHELL_NAV_LABELS[key];
};
