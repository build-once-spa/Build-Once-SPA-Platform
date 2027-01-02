import type { RolePerspectiveId } from '../layout-dogfood/index.ts';

/** Frozen enum of 6-role perspective label keys shared across all showcase presets. */
export const ROLE_PERSPECTIVE_LABEL_KEY = /*#__PURE__*/ Object.freeze({
  DESIGNER: 'designer',
  STAFF: 'staff',
  EM_PM: 'em-pm',
  CTO: 'cto',
  FOUNDER_CEO: 'founder-ceo',
  ACADEMIC_RESEARCHER: 'academic-researcher',
} as const);

/** Union of valid role perspective label keys. */
export type RolePerspectiveLabelKey =
  (typeof ROLE_PERSPECTIVE_LABEL_KEY)[keyof typeof ROLE_PERSPECTIVE_LABEL_KEY];

/** Optional translator callback for localizing role perspective tab labels. */
export type RolePerspectiveTranslator = (key: RolePerspectiveLabelKey) => string;

/** Default English labels for the 6-role perspective tabs. */
export const DEFAULT_ROLE_PERSPECTIVE_LABELS: Readonly<Record<RolePerspectiveId, string>> = /*#__PURE__*/ Object.freeze({
  [ROLE_PERSPECTIVE_LABEL_KEY.DESIGNER]: 'Product Designer',
  [ROLE_PERSPECTIVE_LABEL_KEY.STAFF]: 'Staff Engineer',
  [ROLE_PERSPECTIVE_LABEL_KEY.EM_PM]: 'EM / PM',
  [ROLE_PERSPECTIVE_LABEL_KEY.CTO]: 'CTO',
  [ROLE_PERSPECTIVE_LABEL_KEY.FOUNDER_CEO]: 'Founder / CEO',
  [ROLE_PERSPECTIVE_LABEL_KEY.ACADEMIC_RESEARCHER]: 'Academic / CS Researcher',
});

const ROLE_PERSPECTIVE_KEY_SET: ReadonlySet<string> = new Set<string>(
  Object.values(ROLE_PERSPECTIVE_LABEL_KEY),
);

/** Type guard verifying whether an arbitrary value is a valid RolePerspectiveLabelKey. */
export const isRolePerspectiveLabelKey = (value: unknown): value is RolePerspectiveLabelKey => {
  return typeof value === 'string' && ROLE_PERSPECTIVE_KEY_SET.has(value);
};

/** Resolves a role perspective tab label via optional translator `t`, falling back to defaults. */
export const resolveRolePerspectiveLabel = (
  key: RolePerspectiveLabelKey,
  t?: RolePerspectiveTranslator,
): string => {
  return t?.(key) ?? DEFAULT_ROLE_PERSPECTIVE_LABELS[key];
};
