import { findLayoutInspectorPreset } from '@openwebclient/ui-chrome/inspector';
import type { DisplayDeviceContext, DisplayLayoutMode } from '../display-matrix/index.ts';
import type { DevicePresetSpec, DogfoodDrawerState, RolePerspectiveId } from './types.ts';

const buildDogfoodPreset = (
  id: string,
  inspectorId: string,
  label: string,
  fallbackWidth: number,
  fallbackHeight: number,
  deviceContext: DisplayDeviceContext,
  expectedMode: DisplayLayoutMode,
): DevicePresetSpec => {
  const inspector = findLayoutInspectorPreset(inspectorId);
  return Object.freeze({
    id,
    label,
    width: inspector?.width ?? fallbackWidth,
    height: inspector?.height ?? fallbackHeight,
    deviceContext: Object.freeze(deviceContext),
    expectedMode,
  });
};

/** Canonical DeviceContext presets backed by `@openwebclient/ui-chrome` inspector dimensions across mobile, tablet, desktop, wide, and Smart TV. */
export const DOGFOOD_DEVICE_PRESETS: ReadonlyArray<DevicePresetSpec> = Object.freeze([
  buildDogfoodPreset('mobile-390', 'mobile-portrait', 'Mobile 390×844', 390, 844, { clientClass: 'mobile', inputMode: 'touch' }, 'mobile-compact'),
  buildDogfoodPreset('tablet-768', 'tablet-split', 'Tablet 768×1024', 768, 1024, { clientClass: 'tablet', inputMode: 'touch' }, 'tablet-split'),
  buildDogfoodPreset('desktop-1280', 'desktop-standard', 'Desktop 1280×720', 1280, 720, { clientClass: 'desktop', inputMode: 'pointer' }, 'desktop-standard'),
  buildDogfoodPreset('desktop-wide', 'desktop-wide', 'Wide 1600×900', 1600, 900, { clientClass: 'desktop', inputMode: 'pointer' }, 'desktop-wide'),
  buildDogfoodPreset('tv-1080p', 'tv-1080p', 'TV 1080p', 1920, 1080, { clientClass: 'tv', inputMode: 'dpad' }, 'tv-10ft'),
]);

/** Creates a calm closed-by-default initial state for the 4-Control Layout Dogfooding Drawer. */
export const createInitialDogfoodState = (): DogfoodDrawerState => {
  return {
    isOpen: false,
    activePresetId: null,
    simWidth: 1280,
    simHeight: 720,
    sweepResult: null,
  };
};

/** Validates an untrusted role tab identifier into a canonical `RolePerspectiveId`. */
export const parseRolePerspectiveId = (raw: string | undefined): RolePerspectiveId | null => {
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
};
