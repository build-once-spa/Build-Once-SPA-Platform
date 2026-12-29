export {
  bindDemoDevToolsDock,
  ensureDemoDevToolsElements,
  renderDemoDevToolsDock,
  type DemoDevToolsDockOptions,
} from './demoDevTools.ts';
export { bindLayoutDogfoodDrawer } from './bindDrawer.ts';
export { bindRolePerspectiveTabs } from './bindRoleTabs.ts';
export { LAYOUT_DOGFOOD_STYLES } from './layoutDogfoodStyles.ts';
export { runLiveContainmentSweep } from './layoutDogfoodSweep.ts';
export { DOGFOOD_DEVICE_PRESETS, createInitialDogfoodState, parseRolePerspectiveId } from './presets.ts';
export { renderDogfoodTriggerButton, renderLayoutDogfoodDrawer } from './renderDrawer.ts';
export { renderRolePerspectiveSection } from './renderPerspectives.ts';
export type {
  ContainmentSweepResult,
  DevicePresetSpec,
  DogfoodDrawerState,
  RolePerspectiveId,
  RolePerspectiveMetric,
  RolePerspectiveTab,
} from './types.ts';
