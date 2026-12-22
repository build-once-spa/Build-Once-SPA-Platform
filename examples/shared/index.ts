export {
  bindContainerDisplayMatrix,
  type DisplayMatrixBindOptions,
  type DisplayMatrixController,
  type DisplayMatrixResizeEntryLike,
  type DisplayMatrixResizeObserverLike,
  type DisplayMatrixTargetElement,
} from './bindDisplayMatrix.ts';
export { DISPLAY_MATRIX_STYLES } from './displayMatrixStyles.ts';
export {
  containerWidthToScale,
  detectDisplayDeviceContext,
  isDisplayLayoutMode,
  parseLayoutQueryParams,
  resolveDisplayLayout,
  scaleToContainerWidth,
} from './displayMatrix.ts';
export {
  DISPLAY_LAYOUT_MATRIX,
  DISPLAY_SCALE_MAX_WIDTH,
  DISPLAY_SCALE_MIN_WIDTH,
  type ClientClass,
  type ContainerDimensions,
  type DisplayDeviceContext,
  type DisplayLayoutMode,
  type DisplayLayoutSpec,
  type HeroDensity,
  type InputMode,
  type LayoutDensity,
  type LayoutOverrideSource,
  type NavChromeKind,
  type ParsedLayoutQuery,
  type ResolveDisplayLayoutOptions,
  type ResolvedDisplayLayout,
} from './displayMatrixTypes.ts';
export { bindLayoutDogfoodDrawer, bindRolePerspectiveTabs } from './layoutDogfoodBind.ts';
export { runLiveContainmentSweep } from './layoutDogfoodSweep.ts';
export {
  renderDogfoodTriggerButton,
  renderLayoutDogfoodDrawer,
  renderRolePerspectiveSection,
} from './layoutDogfoodRender.ts';
export { LAYOUT_DOGFOOD_STYLES } from './layoutDogfoodStyles.ts';
export {
  DOGFOOD_DEVICE_PRESETS,
  createInitialDogfoodState,
  type ContainmentSweepResult,
  type DevicePresetSpec,
  type DogfoodDrawerState,
  type RolePerspectiveId,
  type RolePerspectiveMetric,
  type RolePerspectiveTab,
} from './layoutDogfoodTypes.ts';
export {
  bindGuidedTourBar,
  createGuidedTourState,
  markTourStepComplete,
  renderGuidedTourBar,
  type GuidedTourState,
  type GuidedTourStep,
} from './guidedTour.ts';
export { GUIDED_TOUR_STYLES } from './guidedTourStyles.ts';
export {
  DEMO_LIGHT_THEME_STYLES,
  DEMO_THEME_STORAGE_KEY,
  applyDemoTheme,
  bindDemoThemeToggle,
  ensureHeadStylesheet,
  getDemoThemeIcon,
  renderDemoThemeToggleButton,
  resolveInitialDemoTheme,
  toggleDemoTheme,
  type DemoTheme,
} from './demoTheme.ts';
export {
  DEMO_LENS_STORAGE_KEY,
  bindHeroLensStrip,
  parseLensParam,
  persistDemoLens,
  renderHeroLensStrip,
  resolveInitialDemoLens,
} from './heroLens.ts';
export { CLINICAL_PERSPECTIVES, DEFENSE_PERSPECTIVES } from './perspectivePresets.ts';
export { BIO_PERSPECTIVES } from './perspectivePresetsBio.ts';
export { FINANCE_PERSPECTIVES } from './perspectivePresetsFinance.ts';
export {
  bindInPageSectionNav,
  type InPageNavAnchorLike,
  type InPageNavElementLike,
  type InPageNavRootLike,
} from './inPageNav.ts';
export {
  BIO_GLOSSARY,
  CLINICAL_GLOSSARY,
  FINANCE_GLOSSARY,
  attachDemoGlossary,
  buildGlossaryDictionary,
  ensureGlossaryElementsRegistered,
  renderDemoGlossaryPanel,
  type DemoGlossaryInput,
} from './demoGlossary.ts';
