/** Closed-world enforcement modes for `require-ui-version-surface`. */
export const UI_VERSION_SURFACE_MODE = /*#__PURE__*/ Object.freeze({
  OFF: 'off',
  WARN: 'warn',
  ERROR: 'error',
} as const);

const MODE_VALUES: ReadonlySet<string> = new Set(Object.values(UI_VERSION_SURFACE_MODE));

/** Runtime type guard for `UiVersionSurfaceMode`. */
export const isUiVersionSurfaceMode = (value: unknown): value is (typeof UI_VERSION_SURFACE_MODE)[keyof typeof UI_VERSION_SURFACE_MODE] =>
  typeof value === 'string' && MODE_VALUES.has(value);

/** Closed-world UI version surface provenance markers. */
export const UI_VERSION_SURFACE_MARKER = /*#__PURE__*/ Object.freeze({
  SBC_APP_VERSION: 'sbc-app-version',
  DATA_BUILD_VERSION: 'data-build-version',
  FETCH_VERSION_MANIFEST: 'fetchVersionManifest',
} as const);

const MARKER_VALUES: ReadonlySet<string> = new Set(Object.values(UI_VERSION_SURFACE_MARKER));

/** Runtime type guard for `UiVersionSurfaceMarker`. */
export const isUiVersionSurfaceMarker = (value: unknown): value is (typeof UI_VERSION_SURFACE_MARKER)[keyof typeof UI_VERSION_SURFACE_MARKER] =>
  typeof value === 'string' && MARKER_VALUES.has(value);
