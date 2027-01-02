import type { RolePerspectiveTab } from '../layout-dogfood/index.ts';
import { BIO_EXEC_PERSPECTIVES } from './perspectivePresetsBioExec.ts';
import { ROLE_PERSPECTIVE_LABEL_KEY, resolveRolePerspectiveLabel } from './presetsCopy.ts';

/** Domain-tailored 6-role deep-dive perspectives for the WebGL Bio-Imaging & 2-Bit Genetic Codec Workbench. */
export const BIO_PERSPECTIVES: ReadonlyArray<RolePerspectiveTab> = [
  {
    id: 'designer',
    label: resolveRolePerspectiveLabel(ROLE_PERSPECTIVE_LABEL_KEY.DESIGNER),
    focusTag: 'Interactive Science · Middle-Schooler UX',
    headline: 'Complex Medical Imaging & Genomics Made Effortlessly Visual in < 30 Seconds',
    bullets: [
      '<strong>Immediate Visual Cause-and-Effect:</strong> Dragging Window Width/Level (WW/WL) or clicking "Mutate 1 DNA Letter" updates the GPU scan, 3D helix, and amino acid badge in < 16ms.',
      '<strong>Plain-English Guided Tour:</strong> 4-step dismissible quest bar explains CT contrast windows, 2-bit compression, and Silent vs. Nonsense mutations without intimidating jargon.',
      '<strong>Zero-Failure GPU + Software Parity:</strong> Automatically renders crisp WebGL shaders on GPU devices and falls back seamlessly to Canvas 2D on headless or low-power screens.',
      '<strong>Accessibility & Motion Respect:</strong> Auto-pauses 3D helix spin under prefers-reduced-motion, uses monochrome 1.75px SVGs, and holds 0px overflow from 320px to 1920px.',
    ],
    metrics: [
      {
        label: 'Feedback Latency',
        value: '< 16 ms',
        delta: 'Real-time GPU WW/WL & point-mutation updates',
      },
      {
        label: 'Bundle Weight',
        value: '<= 35 kB gz',
        delta: 'Zero Three.js / zero external WebGL bloat',
      },
      {
        label: 'Containment Floor',
        value: '0 Leaks',
        delta: 'Verified 320px..1920px & 0→1 scale sweep',
      },
    ],
  },
  {
    id: 'staff',
    label: resolveRolePerspectiveLabel(ROLE_PERSPECTIVE_LABEL_KEY.STAFF),
    focusTag: 'Pure GLSL · 2-Bit Packed Uint8Array',
    headline: 'Custom GLSL Medical Imaging Shaders + Exact 4.00× Lossless 2-Bit DNA Bit-Packing',
    bullets: [
      '<strong>16-Bit Medical Phantom Shader:</strong> Uploads a procedural 256×256 Uint16Array Shepp-Logan phantom into WebGL textures with live GLSL Window/Level, Viridis, Thermal, and Sobel Edge LUTs.',
      '<strong>Exact 4.00× Lossless 2-Bit Codec:</strong> Packs A=00, C=01, G=10, T=11 (4 bases per byte) with IEEE CRC-32 checksum verification, shrinking 100,000 bases from 100 KB ASCII to 25 KB.',
      '<strong>Live 100K-Base Speed & Memory Race:</strong> Benchmarks naive ASCII string motif scanning vs. bit-packed 2-bit Uint8Array scanning in-browser with exact match-count parity.',
      '<strong>Zero-Framework Build-Once Portability:</strong> Compiles once with @build-once-spa/vite and mounts cleanly at /Build-Once-SPA-Platform/bio/ with live SHA-256 verification.',
    ],
    metrics: [
      {
        label: 'DNA Compression',
        value: '4.00× Exact',
        delta: '100,000 bases: 100 KB ASCII → 25 KB 2-bit',
      },
      {
        label: 'Data Integrity',
        value: 'IEEE CRC-32',
        delta: '100% bit-exact encode → decode roundtrip',
      },
      {
        label: 'External 3D Libs',
        value: '0 KB Deps',
        delta: 'Pure WebGL GLSL + Canvas 2D fallback',
      },
    ],
  },
  {
    id: 'em-pm',
    label: resolveRolePerspectiveLabel(ROLE_PERSPECTIVE_LABEL_KEY.EM_PM),
    focusTag: 'Rapid Scientific UX · Zero Cloud Cost',
    headline: 'Ship Interactive Bio-Imaging & Genomics Tools to Wet-Lab Teams With Zero Server Latency',
    bullets: [
      '<strong>Browser-Native Compute:</strong> Runs 16-bit slice windowing, 3D helix inspection, and 100K-base genome scans locally in milliseconds—no backend GPU queue needed for previews.',
      '<strong>Cross-Disciplinary Alignment:</strong> Clinicians, bioinformaticians, and product managers interact with the exact same URL during sprint reviews via isolated PR preview links.',
      '<strong>Deterministic Regression Gates:</strong> Unit tests verify all 64 codons, Silent/Missense/Nonsense classifications, CRC-32 roundtrips, and headless Chrome containment automatically.',
      '<strong>Unified Platform Governance:</strong> Shares the exact Display Matrix, Guided Tour, 6-Role Switcher, and post-deploy verification pipeline with Clinical, Defense, and Finance apps.',
    ],
    metrics: [
      {
        label: 'Codon Coverage',
        value: '64 / 64',
        delta: 'Complete Standard Genetic Code table tested',
      },
      {
        label: 'Preview GPU Cost',
        value: '$0 / mo',
        delta: 'Client-side WebGL + static edge hosting',
      },
      {
        label: 'Deploy Proof',
        value: 'Auto CDP',
        delta: 'Live headless browser check after deploy',
      },
    ],
  },
  ...BIO_EXEC_PERSPECTIVES,
];
