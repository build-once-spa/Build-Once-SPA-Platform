/** Discriminant kinds for serialized runtime mount patterns in the Vite bootstrap script. */
export const MOUNT_PATTERN_KIND = Object.freeze({
  PREFIX: 'prefix',
  REGEX: 'regex',
} as const);

export type MountPatternKind = (typeof MOUNT_PATTERN_KIND)[keyof typeof MOUNT_PATTERN_KIND];

const MOUNT_PATTERN_KIND_SET = new Set<string>(Object.values(MOUNT_PATTERN_KIND));

/** Type guard for `MountPatternKind`. */
export const isMountPatternKind = (value: unknown): value is MountPatternKind =>
  typeof value === 'string' && MOUNT_PATTERN_KIND_SET.has(value);
