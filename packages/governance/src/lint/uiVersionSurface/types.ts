import type { UI_VERSION_SURFACE_MARKER, UI_VERSION_SURFACE_MODE } from './enums.ts';

/** Enforcement mode type for `require-ui-version-surface`. */
export type UiVersionSurfaceMode = (typeof UI_VERSION_SURFACE_MODE)[keyof typeof UI_VERSION_SURFACE_MODE];

/** Marker type for user-visible UI version provenance surfaces. */
export type UiVersionSurfaceMarker = (typeof UI_VERSION_SURFACE_MARKER)[keyof typeof UI_VERSION_SURFACE_MARKER];

/** Options accepted by `checkUiVersionSurface`. */
export interface UiVersionSurfaceOptions {
  readonly mode?: UiVersionSurfaceMode;
  readonly skipDirs?: ReadonlySet<string>;
}

/** Result returned by `checkUiVersionSurface`. */
export interface UiVersionSurfaceResult {
  readonly ok: boolean;
  readonly status: 'passed' | 'skipped' | 'missing-surface';
  readonly referencesVersionJson: boolean;
  readonly filesScanned: number;
  readonly matchedMarkers: readonly UiVersionSurfaceMarker[];
  readonly violations: readonly string[];
  readonly warnings: readonly string[];
}
