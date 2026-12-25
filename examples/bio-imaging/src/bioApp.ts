import { resolveBasePath, resolveStaticAssetUrl } from '@build-once-spa/runtime-base-path';
import {
  BIO_GLOSSARY,
  applyDemoTheme,
  attachDemoGlossary,
  bindContainerDisplayMatrix,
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
  resolveInitialDemoLens,
  resolveInitialDemoTheme,
  type RolePerspectiveId,
} from '../../shared/index.ts';
import { bindBioControls } from './bioBindings.ts';
import { bindBioMobileDrawer, bindBioRovingTablists } from './bioInteractions.ts';
import { runBioNetworkProbe } from './bioNetworkProof.ts';
import { renderBioWorkbenchHtml } from './bioRender.ts';
import { SLICE_DEPTH_RANGE, WINDOW_LEVEL_RANGE, WINDOW_WIDTH_RANGE } from './bioSliderSpecs.ts';
import { BIO_IMAGING_STYLES } from './bioStyles.ts';
import type { BioNetworkProof, SliceViewerSettings } from './bioTypes.ts';
import { DEFAULT_BENCHMARK_BASES, runDna2BitBenchmark } from './dnaBenchmark.ts';
import { DEFAULT_REFERENCE_DNA, MUTATION_PRESETS, applyPointMutation } from './dnaCodec.ts';
import { generateSheppLoganPhantom } from './sheppLogan.ts';
import { mountDnaHelixViewer, type HelixViewerHandle } from './webglHelixViewer.ts';
import { mountMedicalSliceViewer, type SliceViewerHandle } from './webglSliceViewer.ts';

/** Boots the clean-room WebGL Bio-Imaging & 2-Bit Genetic Codec Workbench at `/bio/`. */
export function mountBioWorkbench(rootEl: HTMLElement | null): void {
  if (!rootEl) return;

  ensureHeadStylesheet('bio-imaging-styles', BIO_IMAGING_STYLES);
  applyDemoTheme(resolveInitialDemoTheme());

  const displayCtrl = bindContainerDisplayMatrix(rootEl, detectDisplayDeviceContext());
  const dogfood = createInitialDogfoodState();
  const tour = createGuidedTourState();
  const realBasePath = resolveBasePath();

  const sliceSettings: SliceViewerSettings = {
    windowWidth: WINDOW_WIDTH_RANGE.fallback,
    windowLevel: WINDOW_LEVEL_RANGE.fallback,
    lut: 'viridis',
    sliceZ: SLICE_DEPTH_RANGE.fallback,
  };

  let phantom = generateSheppLoganPhantom(sliceSettings.sliceZ);
  let activePresetId = 'reset';
  let mutation = applyPointMutation(DEFAULT_REFERENCE_DNA, 8, 'C');
  let benchmark = runDna2BitBenchmark(DEFAULT_BENCHMARK_BASES, 'GATTACA', 4);

  let activeRole: RolePerspectiveId = resolveInitialDemoLens();
  let rolePerspectiveOpen = false;
  let versionSha = 'loading version.json...';
  let sliceBackend: 'webgl' | 'canvas-2d' = 'webgl';
  let helixBackend: 'webgl' | 'canvas-2d' = 'webgl';

  let pendingFocusSelector = '';
  let cleanupDrawer: () => void = () => {};
  let cleanupDogfood: () => void = () => {};
  let cleanupTheme: () => void = () => {};
  let sliceHandle: SliceViewerHandle | null = null;
  let helixHandle: HelixViewerHandle | null = null;

  let networkProof: BioNetworkProof = {
    brokenUrl: '/assets/bio-imaging.js',
    brokenHttpStatus: 'probing...',
    liveUrl: resolveStaticAssetUrl('assets/bio-imaging.js', { basePath: realBasePath }),
    liveHttpStatus: 'probing...',
    liveBytes: 0,
    liveSha256: 'computing...',
  };

  const render = (): void => {
    cleanupDrawer();
    cleanupDogfood();
    cleanupTheme();
    sliceHandle?.dispose();
    helixHandle?.dispose();

    const browserPathname = typeof location !== 'undefined' ? location.pathname : realBasePath;
    rootEl.innerHTML = renderBioWorkbenchHtml({
      sliceSettings, sliceBackend, helixBackend, mutation, activePresetId,
      benchmark, networkProof, browserPathname, versionSha, activeRole, rolePerspectiveOpen,
      layout: displayCtrl.getLayout(), dogfood, tour,
    });

    sliceHandle = mountMedicalSliceViewer(
      rootEl.querySelector<HTMLCanvasElement>('#canvas-medical-slice'),
      phantom,
      sliceSettings,
    );
    sliceBackend = sliceHandle.backend;
    const slicePill = rootEl.querySelector('#slice-backend-pill');
    if (slicePill) {
      slicePill.textContent = `Renderer: ${sliceBackend === 'webgl' ? 'WebGL GLSL 16-Bit' : 'Canvas 2D Fallback'} · 256×256 Uint16`;
    }

    helixHandle = mountDnaHelixViewer(
      rootEl.querySelector<HTMLCanvasElement>('#canvas-dna-helix'),
      mutation.mutatedDna,
      mutation.codonIndex,
    );
    helixBackend = helixHandle.backend;
    const helixPill = rootEl.querySelector('#helix-backend-pill');
    if (helixPill) {
      helixPill.textContent = `${helixBackend === 'webgl' ? 'WebGL 3D Helix' : 'Canvas 2D 3D-Projection'} · Drag to Orbit`;
    }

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
      onRunBenchmark: (scrollIntoView) => {
        benchmark = runDna2BitBenchmark(DEFAULT_BENCHMARK_BASES, 'GATTACA', 6);
        markTourStepComplete(tour, 'run-race');
        render();
        if (scrollIntoView) rootEl.querySelector('#dna-benchmark')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      },
    });

    bindGuidedTourBar(rootEl, tour, render);
    const onRoleChange = (nextRole: RolePerspectiveId): void => {
      activeRole = nextRole;
      markTourStepComplete(tour, 'switch-role');
      render();
    };
    bindRolePerspectiveTabs(
      rootEl,
      onRoleChange,
      (sel) => { pendingFocusSelector = sel; },
      (open) => { rolePerspectiveOpen = open; },
    );

    bindInPageSectionNav(rootEl);
    attachDemoGlossary(rootEl, BIO_GLOSSARY);
    bindBioRovingTablists(rootEl, (sel) => { pendingFocusSelector = sel; });
    cleanupDrawer = bindBioMobileDrawer(rootEl);
    cleanupDogfood = bindLayoutDogfoodDrawer(rootEl, displayCtrl, dogfood, render);
    cleanupTheme = bindDemoThemeToggle(rootEl);

    if (pendingFocusSelector) {
      const el = rootEl.querySelector<HTMLElement>(pendingFocusSelector);
      pendingFocusSelector = '';
      el?.focus();
    }
  };

  render();
  void runBioNetworkProbe(realBasePath).then((p) => { networkProof = p; render(); });

  void globalThis
    .fetch?.(resolveStaticAssetUrl('version.json', { basePath: realBasePath }))
    .then((r) => (r.ok ? r.json() : null))
    .then((d: { commitSha?: string; releaseId?: string } | null) => {
      versionSha = d ? `${(d.commitSha || '').slice(0, 8)} (${d.releaseId || 'stamped'})` : 'local-bio-sha';
      render();
    })
    .catch(() => { versionSha = 'offline-bundle'; render(); });
}

if (typeof document !== 'undefined') {
  mountBioWorkbench(document.getElementById('bio-root'));
}
