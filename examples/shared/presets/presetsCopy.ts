import type { RolePerspectiveId } from '../layout-dogfood/index.ts';

/** Ordered list of 6-role perspective label keys shared across all showcase presets. */
export const ROLE_PERSPECTIVE_LABEL_KEYS = [
  'designer',
  'staff',
  'em-pm',
  'cto',
  'founder-ceo',
  'academic-researcher',
] as const;

/** Union of valid role perspective label keys. */
export type RolePerspectiveLabelKey = (typeof ROLE_PERSPECTIVE_LABEL_KEYS)[number];

/** Optional translator callback for localizing role perspective tab labels. */
export type RolePerspectiveTranslator = (key: RolePerspectiveLabelKey) => string;

/** Default English labels for the 6-role perspective tabs. */
export const DEFAULT_ROLE_PERSPECTIVE_LABELS: Readonly<Record<RolePerspectiveId, string>> = Object.freeze({
  designer: 'Product Designer',
  staff: 'Staff Engineer',
  'em-pm': 'EM / PM',
  cto: 'CTO',
  'founder-ceo': 'Founder / CEO',
  'academic-researcher': 'Academic / CS Researcher',
});

const ROLE_PERSPECTIVE_KEY_SET: ReadonlySet<string> = new Set(ROLE_PERSPECTIVE_LABEL_KEYS);

/** Type guard verifying whether an arbitrary string is a valid RolePerspectiveLabelKey. */
export const isRolePerspectiveLabelKey = (value: string): value is RolePerspectiveLabelKey => {
  return ROLE_PERSPECTIVE_KEY_SET.has(value);
};

/** Resolves a role perspective tab label via optional translator `t`, falling back to defaults. */
export const resolveRolePerspectiveLabel = (
  key: RolePerspectiveLabelKey,
  t?: RolePerspectiveTranslator,
): string => {
  return t?.(key) ?? DEFAULT_ROLE_PERSPECTIVE_LABELS[key];
};
