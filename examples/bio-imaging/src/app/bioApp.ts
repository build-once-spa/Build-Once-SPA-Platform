import { createClientRouter } from '@build-once-spa/client-router';
import {
  BIO_GLOSSARY,
  DEMO_CINEMA_TOKEN_STYLES,
  applyDemoTheme,
  attachDemoGlossary,
  bindContainerDisplayMatrix,
  bindDemoDevToolsDock,
  bindDemoThemeToggle,
  bindGuidedTourBar,
  bindInPageSectionNav,
  bindLayoutDogfoodDrawer,
  bindRolePerspectiveTabs,
  createGuidedTourState,
  createInitialDogfoodState,
  detectDisplayDeviceContext,
  ensureHeadStylesheet,
  markTourStepComplete,
  createActionRunState,
  resolveInitialDemoLens,
  resolveInitialDemoTheme,
  type ActionRunStamp,
  type RolePerspectiveId,
} from '#shared';
import { createDefaultSliceSettings, createInitialBioProof, loadBioLiveProof } from './bioAppHelpers.ts';
import { bindBioControls } from '../routes/workbench/bioBindings.ts';
import { createBioBenchmarkController } from '../routes/workbench/bioBenchmarkAction.ts';
import { bindBioMobileDrawer, bindBioRovingTablists } from '../components/bioInteractions.ts';
import { renderBioWorkbenchHtml } from './bioRender.ts';
import { BIO_IMAGING_STYLES } from '../shared/styles/bioStyles.ts';
import {
  DEFAULT_BENCHMARK_BASES,
  DEFAULT_REFERENCE_DNA,
  MUTATION_PRESETS,
  applyPointMutation,
  runDna2BitBenchmark,
} from '../features/codec/index.ts';
import { generateSheppLoganPhantom } from '../features/imaging/index.ts';
import type { BioNetworkProof } from '../shared/types.ts';
import {
  mountDnaHelixViewer,
  mountMedicalSliceViewer,
  type HelixViewerHandle,
  type SliceViewerHandle,
} from '../features/imaging/index.ts';

/** Boots the clean-room WebGL Bio-Imaging & 2-Bit Genetic Codec Workbench at `/bio/`. */
export const mountBioWorkbench = (rootEl: HTMLElement | null): void => {
  if (!rootEl) return;

  ensureHeadStylesheet('demo-cinema-tokens', DEMO_CINEMA_TOKEN_STYLES);
  ensureHeadStylesheet('bio-imaging-styles', BIO_IMAGING_STYLES);
  applyDemoTheme(resolveInitialDemoTheme());

  const displayCtrl = bindContainerDisplayMatrix(rootEl, detectDisplayDeviceContext());
  const dogfood = createInitialDogfoodState();
  const tour = createGuidedTourState();

  const router = createClientRouter();
  const realBasePath = router.basePath;
  const initialRoute = router.resolveCurrent();
  const sliceSettings = createDefaultSliceSettings();

  let phantom = generateSheppLoganPhantom(sliceSettings.sliceZ);
  let activePresetId = 'reset';
  let mutation = applyPointMutation(DEFAULT_REFERENCE_DNA, 8, 'C');
  let benchmark = runDna2BitBenchmark(DEFAULT_BENCHMARK_BASES, 'GATTACA', 4);
  let benchmarkRunStamp: ActionRunStamp | null = null;

  let activeRole: RolePerspectiveId = resolveInitialDemoLens();
  let rolePerspectiveOpen = false;
  let versionSha = 'loading version.json...';
  let sliceBackend: 'webgl' | 'canvas-2d' = 'webgl';
  let helixBackend: 'webgl' | 'canvas-2d' = 'webgl';

  let pendingFocusSelector = '';
  let cleanupDrawer: () => void = () => { };
  let cleanupDogfood: () => void = () => { };
  let cleanupDevTools: () => void = () => { };
  let cleanupTheme: () => void = () => { };

  let sliceHandle: SliceViewerHandle | null = null;
  let helixHandle: HelixViewerHandle | null = null;
  let networkProof: BioNetworkProof = createInitialBioProof(realBasePath);
  const benchmarkAction = createBioBenchmarkController({
    rootEl,
    state: createActionRunState(),
    compute: () => runDna2BitBenchmark(DEFAULT_BENCHMARK_BASES, 'GATTACA', 6),
    onBenchmark: (next) => { benchmark = next; },
    onStamp: (stamp) => { benchmarkRunStamp = stamp; },
  });

  const render = (): void => {
    cleanupDrawer();
    cleanupDogfood();
    cleanupDevTools();
    cleanupTheme();
    sliceHandle?.dispose();
    helixHandle?.dispose();

    const browserPathname = initialRoute.href ?? realBasePath;
    rootEl.innerHTML = renderBioWorkbenchHtml({
      sliceSettings, sliceBackend, helixBackend, mutation, activePresetId,
      benchmark, benchmarkRunStamp, networkProof, browserPathname, versionSha, activeRole, rolePerspectiveOpen,
      layout: displayCtrl.getLayout(), dogfood, tour,
    });

    sliceHandle = mountMedicalSliceViewer(rootEl.querySelector<HTMLCanvasElement>('#canvas-medical-slice'), phantom, sliceSettings);
    sliceBackend = sliceHandle.backend;
    const slicePill = rootEl.querySelector('#slice-backend-pill');
    if (slicePill) slicePill.textContent = `Renderer: ${sliceBackend === 'webgl' ? 'WebGL GLSL 16-Bit' : 'Canvas 2D Fallback'} · 256×256 Uint16`;

    helixHandle = mountDnaHelixViewer(rootEl.querySelector<HTMLCanvasElement>('#canvas-dna-helix'), mutation.mutatedDna, mutation.codonIndex);
    helixBackend = helixHandle.backend;
    const helixPill = rootEl.querySelector('#helix-backend-pill');
    if (helixPill) helixPill.textContent = `${helixBackend === 'webgl' ? 'WebGL 3D Helix' : 'Canvas 2D 3D-Projection'} · Drag to Orbit`;

    bindBioControls(rootEl, sliceSettings, {
      onSliceLiveUpdate: (regen) => {
        if (regen) phantom = generateSheppLoganPhantom(sliceSettings.sliceZ);
        sliceHandle?.update(phantom, sliceSettings);
      },
      onLutChange: (lut) => {
        sliceSettings.lut = lut;
        markTourStepComplete(tour, 'switch-lut');
        render();
      },
      onMutationPreset: (presetId) => {
        const preset = MUTATION_PRESETS.find((p) => p.id === presetId);
        if (!preset) return;
        activePresetId = preset.id;
        mutation = applyPointMutation(DEFAULT_REFERENCE_DNA, preset.baseIndex, preset.nextBase);
        if (preset.id !== 'reset') markTourStepComplete(tour, 'mutate-dna');
        render();
      },
      onRunBenchmark: (scrollIntoView, triggerId) => {
        markTourStepComplete(tour, 'run-race');
        void benchmarkAction.run(triggerId, scrollIntoView);
      },
    });

    bindGuidedTourBar(rootEl, tour, render);
    bindRolePerspectiveTabs(rootEl, (nextRole) => {
      activeRole = nextRole;
      markTourStepComplete(tour, 'switch-role');
      render();
    }, (sel) => { pendingFocusSelector = sel; }, (open) => { rolePerspectiveOpen = open; });
    bindInPageSectionNav(rootEl);
    attachDemoGlossary(rootEl, BIO_GLOSSARY);
    bindBioRovingTablists(rootEl, (sel) => { pendingFocusSelector = sel; });

    cleanupDrawer = bindBioMobileDrawer(rootEl);
    cleanupDogfood = bindLayoutDogfoodDrawer(rootEl, displayCtrl, dogfood, render);
    cleanupDevTools = bindDemoDevToolsDock(rootEl, { appLabel: 'Bio-Imaging & DNA Lab', route: '/bio/' });
    cleanupTheme = bindDemoThemeToggle(rootEl);

    if (pendingFocusSelector) {
      const el = rootEl.querySelector<HTMLElement>(pendingFocusSelector);
      pendingFocusSelector = '';
      el?.focus();
    }
  };

  render();
  loadBioLiveProof(rootEl, realBasePath, (proof) => { networkProof = proof; }, (sha) => { versionSha = sha; });
};
