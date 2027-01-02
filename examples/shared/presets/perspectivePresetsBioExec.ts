import type { RolePerspectiveTab } from '../layout-dogfood/index.ts';
import { ROLE_PERSPECTIVE_LABEL_KEY, resolveRolePerspectiveLabel } from './presetsCopy.ts';

/** Executive & academic role perspectives for the Bio-Imaging & DNA Lab workbench. */
export const BIO_EXEC_PERSPECTIVES: ReadonlyArray<RolePerspectiveTab> = [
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
      {
        label: 'Polyglot Targets',
        value: '5 Languages',
        delta: 'TS · JS · Python · C#/ASP.NET · C++',
      },
      {
        label: 'External Lib Bloat',
        value: '–94% Size',
        delta: '<= 35 kB gz vs. ~600 kB Three.js+React stack',
      },
      {
        label: 'RFC Compliance',
        value: '42 Rules v2.17',
        delta: 'Deterministic AST + SARIF 2.1.0 + CDP',
      },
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
      {
        label: 'Demo Infra Bill',
        value: '$0.00–$1.50/mo',
        delta: 'Unlimited client-side WebGL traffic',
      },
      {
        label: 'PHI Exposure Risk',
        value: '0% (Synthetic)',
        delta: 'Clean-room Shepp-Logan + synthetic DNA',
      },
      {
        label: 'Investor Aha Time',
        value: '< 15 sec',
        delta: 'Interactive WW/WL + 3D DNA + 4× Codec',
      },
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
      {
        label: 'Alphabet Efficiency',
        value: '2.00 bits/bp',
        delta: 'Matches Shannon lower bound log2(4)',
      },
      {
        label: 'Shader Grid',
        value: '65,536 px',
        delta: '256×256 16-bit phantom + 3×3 Sobel kernel',
      },
      {
        label: 'Codon Surjection',
        value: '64 → 20+Stop',
        delta: 'Live Silent / Missense / Nonsense proof',
      },
    ],
  },
];
