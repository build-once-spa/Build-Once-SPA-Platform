import type { BasePathPattern } from '../types.ts';

/**
 * Default mount patterns for immutable S3/CloudFront deployments:
 * - `/previews/<preview-id>` (ephemeral PR previews, e.g. `/previews/pr-142`)
 * - `/releases/<release-tag>` (pinned release snapshots, e.g. `/releases/v2.4.0-a1b2c3d`)
 */
export const DEFAULT_MOUNT_PATTERNS: readonly BasePathPattern[] = Object.freeze([
  /^\/previews\/[^/]+/,
  /^\/releases\/[^/]+/,
]);

/**
 * Protocols used by packaged Smart TV / hybrid web containers (Samsung Tizen `.wgt`,
 * LG WebOS `.ipk`, Capacitor, Electron, browser extensions) where root-relative `/`
 * paths resolve against the device filesystem instead of the app bundle directory.
 */
export const PACKAGED_APP_PROTOCOLS: readonly string[] = Object.freeze([
  'file:',
  'app:',
  'widget:',
  'capacitor:',
  'chrome-extension:',
]);

export const DEFAULT_META_TAG_NAME = 'app-base-path';
