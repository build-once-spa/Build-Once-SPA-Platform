import type { DevicePresetSpec, DogfoodDrawerState, RolePerspectiveId } from './types.ts';

/** Canonical DeviceContext presets spanning mobile, tablet, desktop, wide, and 10-foot Smart TV. */
export const DOGFOOD_DEVICE_PRESETS: ReadonlyArray<DevicePresetSpec> = Object.freeze([
  Object.freeze({
    id: 'mobile-390',
    label: 'Mobile 390×844',
    width: 390,
    height: 844,
    deviceContext: Object.freeze({ clientClass: 'mobile', inputMode: 'touch' }),
    expectedMode: 'mobile-compact',
  }),
  Object.freeze({
    id: 'tablet-768',
    label: 'Tablet 768×1024',
    width: 768,
    height: 1024,
    deviceContext: Object.freeze({ clientClass: 'tablet', inputMode: 'touch' }),
    expectedMode: 'tablet-split',
  }),
  Object.freeze({
    id: 'desktop-1280',
    label: 'Desktop 1280×720',
    width: 1280,
    height: 720,
    deviceContext: Object.freeze({ clientClass: 'desktop', inputMode: 'pointer' }),
    expectedMode: 'desktop-standard',
  }),
  Object.freeze({
    id: 'desktop-wide',
    label: 'Wide 1600×900',
    width: 1600,
    height: 900,
    deviceContext: Object.freeze({ clientClass: 'desktop', inputMode: 'pointer' }),
    expectedMode: 'desktop-wide',
  }),
  Object.freeze({
    id: 'tv-1080p',
    label: 'TV 1080p',
    width: 1920,
    height: 1080,
    deviceContext: Object.freeze({ clientClass: 'tv', inputMode: 'dpad' }),
    expectedMode: 'tv-10ft',
  }),
]);

/** Creates a calm closed-by-default initial state for the 4-Control Layout Dogfooding Drawer. */
export function createInitialDogfoodState(): DogfoodDrawerState {
  return {
    isOpen: false,
    activePresetId: null,
    simWidth: 1280,
    simHeight: 720,
    sweepResult: null,
  };
}

/** Validates an untrusted role tab identifier into a canonical `RolePerspectiveId`. */
export function parseRolePerspectiveId(raw: string | undefined): RolePerspectiveId | null {
  switch (raw) {
    case 'designer':
    case 'staff':
    case 'em-pm':
    case 'cto':
    case 'founder-ceo':
    case 'academic-researcher':
      return raw;
    default:
      return null;
  }
}
