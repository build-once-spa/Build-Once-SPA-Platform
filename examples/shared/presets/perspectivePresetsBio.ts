import type { RolePerspectiveTab } from '../layout-dogfood/index.ts';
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
      { label: 'Feedback Latency', value: '< 16 ms', delta: 'Real-time GPU WW/WL & point-mutation updates' },
      { label: 'Bundle Weight', value: '<= 35 kB gz', delta: 'Zero Three.js / zero external WebGL bloat' },
      { label: 'Containment Floor', value: '0 Leaks', delta: 'Verified 320px..1920px & 0→1 scale sweep' },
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
      { label: 'DNA Compression', value: '4.00× Exact', delta: '100,000 bases: 100 KB ASCII → 25 KB 2-bit' },
      { label: 'Data Integrity', value: 'IEEE CRC-32', delta: '100% bit-exact encode → decode roundtrip' },
      { label: 'External 3D Libs', value: '0 KB Deps', delta: 'Pure WebGL GLSL + Canvas 2D fallback' },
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
      { label: 'Codon Coverage', value: '64 / 64', delta: 'Complete Standard Genetic Code table tested' },
      { label: 'Preview GPU Cost', value: '$0 / mo', delta: 'Client-side WebGL + static edge hosting' },
      { label: 'Deploy Proof', value: 'Auto CDP', delta: 'Live headless browser check after deploy' },
    ],
  },
  {
    id: 'cto',
    label: resolveRolePerspectiveLabel(ROLE_PERSPECTIVE_LABEL_KEY.CTO),
    focusTag: 'Polyglot Bio/ML Stack · Zero Bloat',
    headline: 'Unify Python ML Pipelines, C++ Imaging Engines & WebGL Portals Under One Governance Plane',
    bullets: [
      '<strong>Polyglot [0, 1] Governance:</strong> Enforce `@build-once-spa/governance@0.1.5` across Python (`data-ml-pipeline`, `mypy`/`ruff` SARIF), C++ (`clang-tidy` SARIF), and TypeScript WebGL portals.',
      '<strong>Zero-Bloat Bundle Discipline:</strong> Delivering custom WebGL 2D/3D scientific visualization in <= 35 kB gzip avoids 600+ kB framework/Three.js cold-start penalties on hospital networks.',
      '<strong>Strict In-Account Security:</strong> Zero external API calls, zero telemetry leakage, and full in-account Private Origin Gate + Edge CDN residency for regulated life-sciences environments.',
      '<strong>Multi-Vertical Proof:</strong> Demonstrates one lean platform powering Regulated Healthcare, Sovereign Defense Enclaves, Institutional Finance, and Computational Biology.',
    ],
    metrics: [
      { label: 'Polyglot Targets', value: '5 Languages', delta: 'TS · JS · Python · C#/ASP.NET · C++' },
      { label: 'External Lib Bloat', value: '–94% Size', delta: '<= 35 kB gz vs. ~600 kB Three.js+React stack' },
      { label: 'RFC Compliance', value: '42 Rules v2.17', delta: 'Deterministic AST + SARIF 2.1.0 + CDP' },
    ],
  },
  {
    id: 'founder-ceo',
    label: resolveRolePerspectiveLabel(ROLE_PERSPECTIVE_LABEL_KEY.FOUNDER_CEO),
    focusTag: 'Biotech Investor Demos · Capital Efficiency',
    headline: 'Turn Abstract Biotech Algorithms Into Unforgettable Live Visual Demos for Investors & Partners',
    bullets: [
      '<strong>Instant "Aha" in Partner Meetings:</strong> Let pharma and hospital buyers scrub a live 16-bit medical scan, orbit a 3D DNA helix, and trigger real point mutations right in their browser.',
      '<strong>Zero Cloud GPU Burn for Demos:</strong> Static client-side WebGL handles unlimited concurrent investor and conference traffic at pennies per month.',
      '<strong>Clean-Room IP Safety:</strong> 100% procedural Shepp-Logan phantom and synthetic DNA sequences ensure zero patient PHI exposure during public showcases.',
      '<strong>Enterprise-Ready Architecture Underneath:</strong> Same cloud-agnostic private residency, token-gated PR previews, and SHA provenance ready when pilots convert to production.',
    ],
    metrics: [
      { label: 'Demo Infra Bill', value: '$0.00–$1.50/mo', delta: 'Unlimited client-side WebGL traffic' },
      { label: 'PHI Exposure Risk', value: '0% (Synthetic)', delta: 'Clean-room Shepp-Logan + synthetic DNA' },
      { label: 'Investor Aha Time', value: '< 15 sec', delta: 'Interactive WW/WL + 3D DNA + 4× Codec' },
    ],
  },
  {
    id: 'academic-researcher',
    label: resolveRolePerspectiveLabel(ROLE_PERSPECTIVE_LABEL_KEY.ACADEMIC_RESEARCHER),
    focusTag: 'Information Theory · GPU Image Processing',
    headline: 'Shannon-Optimal 2-Bit Alphabet Encoding, GPU Convolution & Codon Information Maps',
    bullets: [
      '<strong>Shannon Entropy Bound:</strong> For a 4-symbol alphabet Σ={A,C,G,T}, H(Σ) = log2(4) = 2 bits/symbol—achieving an exact theoretical 4.00× lossless reduction over 8-bit ASCII.',
      '<strong>GPU Fragment-Shader Windowing & Sobel:</strong> Performs linear Window/Level intensity mapping and 3×3 Sobel gradient edge detection in parallel across all 65,536 pixels.',
      '<strong>Genetic Code Degeneracy Analysis:</strong> Demonstrates the 64→21 surjection (20 amino acids + 3 stop codons), contrasting 3rd-base wobble (Silent) against Missense and premature Nonsense stops.',
      '<strong>Deterministic Reproducibility:</strong> Seeded PRNG genome synthesis, deterministic Shepp-Logan ellipse summation, and IEEE 802.3 CRC-32 checksums enable bit-exact replication.',
    ],
    metrics: [
      { label: 'Alphabet Efficiency', value: '2.00 bits/bp', delta: 'Matches Shannon lower bound log2(4)' },
      { label: 'Shader Grid', value: '65,536 px', delta: '256×256 16-bit phantom + 3×3 Sobel kernel' },
      { label: 'Codon Surjection', value: '64 → 20+Stop', delta: 'Live Silent / Missense / Nonsense proof' },
    ],
  },
];
