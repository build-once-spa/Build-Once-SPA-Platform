import {
  BIO_GLOSSARY,
  BIO_PERSPECTIVES,
  createGuidedTourState,
  renderDemoDevToolsDock,
  renderDemoGlossaryPanel,
  renderDemoThemeToggleButton,
  renderDogfoodTriggerButton,
  SHELL_NAV_LABEL_KEY,
  resolveShellNavLabel,
  renderGuidedTourBar,
  renderLayoutDogfoodDrawer,
  renderRolePerspectiveSection,
  type ActionRunStamp,
  type DogfoodDrawerState,
  type GuidedTourState,
  type GuidedTourStep,
  type ResolvedDisplayLayout,
  type RolePerspectiveId,
} from '#shared';
import { BIO_ICONS } from '../components/bioInteractions.ts';
import {
  renderBenchmarkAndProofSection,
  renderHelixAndMutationSection,
  renderSliceViewerSection,
} from '../routes/workbench/index.ts';
import type {
  BioNetworkProof,
  Dna2BitBenchmarkResult,
  PointMutationReport,
  SliceViewerSettings,
} from '../shared/types.ts';

/** Immutable render snapshot for the WebGL Bio-Imaging & 2-Bit Genetic Codec Workbench. */
export interface BioWorkbenchViewModel {
  readonly sliceSettings: SliceViewerSettings;
  readonly sliceBackend: 'webgl' | 'canvas-2d';
  readonly helixBackend: 'webgl' | 'canvas-2d';
  readonly mutation: PointMutationReport;
  readonly activePresetId: string;
  readonly benchmark: Dna2BitBenchmarkResult;
  readonly benchmarkRunStamp?: ActionRunStamp | null;
  readonly networkProof: BioNetworkProof;
  readonly browserPathname: string;
  readonly versionSha: string;
  readonly activeRole: RolePerspectiveId;
  readonly rolePerspectiveOpen?: boolean;
  readonly layout: ResolvedDisplayLayout;
  readonly dogfood: DogfoodDrawerState;
  readonly tour?: GuidedTourState;
}

const BIO_TOUR_STEPS: ReadonlyArray<GuidedTourStep> = Object.freeze([
  {
    id: 'run-race',
    prompt: 'Click "Run Speed & Memory Race"',
    why: 'Proves 2-bit DNA bit-packing shrinks 100 KB → 25 KB (exact 4.00× lossless) live in your browser.',
    targetSelector: '#btn-hero-race',
  },
  {
    id: 'switch-lut',
    prompt: 'Switch Medical Colormap to Sobel Edge',
    why: 'Watch the 16-bit Shepp-Logan phantom highlight anatomical boundaries via live 3×3 convolution.',
    targetSelector: '#medical-slice',
  },
  {
    id: 'mutate-dna',
    prompt: 'Click "Nonsense (C9→A: Tyr→STOP)"',
    why: 'See how flipping 1 single DNA letter turns an amino acid into a premature STOP signal on the 3D helix.',
    targetSelector: '#dna-helix-lab',
  },
  {
    id: 'switch-role',
    prompt: 'Inspect a Stakeholder Lens below',
    why: 'Compare Product Designer, Staff Engineer, EM/PM, CTO, Founder/CEO, and CS Researcher impact.',
    targetSelector: '#role-perspectives',
  },
]);

const renderTopbar = (dogfoodOpen: boolean): string => {
  return `
    <a class="skip-link" href="#top">${resolveShellNavLabel(SHELL_NAV_LABEL_KEY.SKIP_TO_MAIN)}</a>
    <nav class="topbar" aria-label="Primary Bio-Imaging Navigation">
      <div class="topbar-inner">
        <a class="brand" href="#top">
          <span class="brand-mark" aria-hidden="true">${BIO_ICONS['dna']}</span>
          <span>WebGL Bio-Imaging &amp; DNA Lab</span>
        </a>
        <div class="topnav">
          <a href="#medical-slice">16-Bit Slice</a>
          <a href="#dna-helix-lab">3D Helix</a>
          <a href="#dna-benchmark">Speed Race</a>
          <a href="#role-perspectives">Roles</a>
          <a href="https://build-once-spa-platform.web.app/">Clinical ↗</a>
          <a href="https://build-once-spa-platform.web.app/defense/">Defense ↗</a>
          <a href="https://build-once-spa-platform.web.app/finance/">Finance ↗</a>
        </div>
        <div class="topbar-actions">
          <span class="pill">Zero Three.js · 4.00×</span>
          ${renderDemoThemeToggleButton()}
          ${renderDogfoodTriggerButton(dogfoodOpen)}
          <button type="button" class="nav-toggle" id="btn-mobile-nav" aria-expanded="false" aria-controls="mobile-nav-drawer" aria-label="${resolveShellNavLabel(SHELL_NAV_LABEL_KEY.OPEN_MENU_ARIA)}">${BIO_ICONS['menu']}</button>
        </div>
      </div>
    </nav>
    <div id="mobile-nav-backdrop" class="drawer-backdrop" hidden></div>
    <aside id="mobile-nav-drawer" class="mobile-drawer" role="dialog" aria-modal="true" aria-label="Bio Workbench Navigation" hidden>
      <div class="drawer-head">
        <strong>${resolveShellNavLabel(SHELL_NAV_LABEL_KEY.DRAWER_TITLE)}</strong>
        <button type="button" id="btn-close-drawer" aria-label="${resolveShellNavLabel(SHELL_NAV_LABEL_KEY.CLOSE_MENU_ARIA)}">${BIO_ICONS['close']}</button>
      </div>
      <nav class="drawer-nav" aria-label="Mobile Bio Workbench Navigation">
        <a href="#medical-slice">16-Bit Medical Slice Viewer</a>
        <a href="#dna-helix-lab">3D B-DNA Helix &amp; Mutations</a>
        <a href="#dna-benchmark">100K-Base 2-Bit Speed Race</a>
        <a href="#role-perspectives">6-Role Perspectives</a>
        <a href="https://build-once-spa-platform.web.app/">Clinical Portal ↗</a>
        <a href="https://build-once-spa-platform.web.app/defense/">Defense FMV Console ↗</a>
        <a href="https://build-once-spa-platform.web.app/finance/">Finance PnL Explorer ↗</a>
      </nav>
    </aside>`;
};

/** Pure HTML renderer for the WebGL Bio-Imaging & 2-Bit Genetic Codec Workbench. */
export const renderBioWorkbenchHtml = (vm: BioWorkbenchViewModel): string => {
  const tour = vm.tour ?? createGuidedTourState();
  const rerunBenchmark = Boolean(vm.benchmarkRunStamp);

  return `
    ${renderTopbar(vm.dogfood.isOpen)}
    <main class="wrap" id="top">
      <header class="banner">
        <div>
          <div class="kicker">Build-Once-SPA-Platform · Pure WebGL GLSL + 2-Bit Genomics Proof</div>
          <h1>WebGL Bio-Imaging &amp; 2-Bit Genetic Codec Workbench</h1>
          <p class="sub">Zero-dependency <strong>WebGL GLSL 16-bit Shepp-Logan medical imaging slice viewer</strong>, interactive <strong>3D B-DNA double helix</strong> with live Silent/Missense/Nonsense point-mutation lab, and an exact <strong>4.00× lossless 2-bit DNA codec</strong> benchmarked over 100,000 bases — compiled once and mounted at <code>/bio/</code>.</p>
        </div>
        <button type="button" class="btn primary race-btn" id="btn-hero-race">${BIO_ICONS['zap']}<span data-action-label>${rerunBenchmark ? 'Re-Run 100K-Base Speed Race' : 'Run 100K-Base Speed Race'}</span></button>
      </header>
      ${renderRolePerspectiveSection(
    BIO_PERSPECTIVES,
    vm.activeRole,
    '6-Role Stakeholder Deep Dive',
    'Switch personas (Designer → Staff Engineer → EM/PM → CTO → Founder/CEO → CS Researcher) to inspect zero-bloat WebGL shaders, 2-bit genetic codecs, and polyglot RFC governance.',
    Boolean(vm.rolePerspectiveOpen),
  )}
      ${renderGuidedTourBar('Explore Medical Shaders, 3D DNA & 4.00× Compression in 4 Steps', BIO_TOUR_STEPS, tour)}
      ${renderSliceViewerSection(vm.sliceSettings, vm.sliceBackend)}
      ${renderHelixAndMutationSection(vm.mutation, vm.activePresetId, vm.helixBackend)}
      ${renderBenchmarkAndProofSection(vm.benchmark, vm.networkProof, vm.browserPathname, vm.versionSha, vm.benchmarkRunStamp)}
      ${renderDemoGlossaryPanel(
    BIO_GLOSSARY,
    'Terminology & Plain-English Reference',
    'Formal expansions & clear meanings for WebGL GLSL shaders, medical phantoms & 2-bit genomics',
  )}
    </main>
    ${renderLayoutDogfoodDrawer(vm.layout, vm.dogfood)}
    ${renderDemoDevToolsDock()}
  `;
};
