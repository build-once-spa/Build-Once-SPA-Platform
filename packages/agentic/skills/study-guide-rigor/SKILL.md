---
name: study-guide-rigor
description: >-
  Authors, audits, pokes holes in, and enforces cross-guide parity for technical
  and academic CS study guides (algorithms, computational theory, Principal
  systems/RFCs). Use when assessing guide quality, fixing symbol collisions or
  forward references, tightening Mermaid diagrams, or updating guides to parity.
---

# Academic & Technical Study Guide Rigor Standard

## 1. Automated Mechanical Pre-Check

Before doing a conceptual pass on any Markdown guide, run the bundled linter:

```bash
python3 scripts/audit_guide.py <path/to/guide.md>
```

It catches:
- Mermaid diagram syntax pitfalls (unsupported types, unquoted parentheses/brackets in node labels, HTML tags).
- Dense prose blocks (`> 120` words in a single unbroken paragraph without bullets).
- Non-Latin / mathematical symbols (`Θ`, `Ω`, `Φ`, `∀`, `∃`, `∈`, `⊆`, `×`, `⊔`, etc.) that lack a nearby pronunciation note on first appearance.
- Broken relative Markdown links and duplicate/colliding headings.

## 2. Conceptual & Pedagogical Checklist (Pokehole Audit)

When asked to assess, poke holes in, or upgrade a study guide, evaluate every dimension explicitly:

1. **Logical progression & zero forward references**:
   - Every term, symbol, and concept must be defined **before** it is used (e.g., never introduce recurrence notation or Markov state keys before defining them).
   - Components must be defined before relations built on top of them.
2. **Dual definitions + intuitive headings**:
   - Pair every formal mathematical definition with a clear **plain-word definition** and explain *why* it matters in practice.
   - Give major headings both an **intuitive name** and the **formal term**.
3. **Zero-Friction Notation & Table Hygiene**:
   - **Never dump a flat 20+ row symbol wall** at the top of a guide: group symbols into **3–4 small logical families** (*Everyday Logic*, *Rules vs. Reality*, *Sets & Loops*, *Growth/Functions*) and tell readers they do not need to memorize it up front.
   - Use a **4-column human-first table** (`Symbol & Say It Aloud | 1-Line Plain Meaning | Tiny Concrete Example | Read Out Loud / Code`) with zero jargon-inside-jargon definitions, a pronunciation note at the **first instance** of every non-English symbol, and one symbol per row.
   - **Inline "Read aloud" translations:** Immediately below every dense multi-symbol formula or equation in the body (e.g., `Γ ⊢ φ ⟹ Γ ⊨ φ`, induction schemas, ROI equations), add a concise `*(Read aloud: "...")*` plain-English sentence so readers never have to scroll back to Part 0 to stitch symbols together.
   - **Concrete anchor before formal abstraction:** Ground abstract frameworks (e.g., 3D spaces, `Π = (𝒟, 𝒴, R, Φ)`) in one tiny concrete example (`"3 + 4"` → `7`, Two-Sum) *before* introducing formal notation.
   - Audit for symbol collisions (e.g., never overload `W` for both candidate space and feasible set, or `x` with Cartesian `×`).
4. **Problem-first framing, quantitative comparative pedagogy & scanability**:
   - Enumerate concrete problems, gaps, and costs first; then map each solution, invariant, or design requirement directly back to the problem it solves.
   - **Quantitative Comparative Pedagogy (`SHOULD` — RFC-001 §10.7):** Pair abstract concepts with concrete naive-vs-optimal numerical contrasts so readers feel *why* the concept matters—operation counts, wall-clock latency, and memory at realistic input sizes (e.g., $n = 10^5$: $O(n^2) \approx 10^{10}$ ops vs. $O(n \log n) \approx 1.7 \times 10^6$ ops) in CS/algorithm guides, plus assumption-stated dollar (`$/yr`), engineering-time (`eng-hrs/yr`), and blast-radius trade-offs in Principal systems/RFC guides (never fabricate ungrounded numbers).
   - Break multi-point paragraphs into scannable bullets.
5. **Mermaid diagram discipline**:
   - Use only supported types: `flowchart TD/LR`, `graph TD/LR`, `sequenceDiagram`, `stateDiagram-v2`, `classDiagram`, `erDiagram`, `xychart-beta`.
   - Always quote node labels containing parentheses, brackets, or punctuation: `id["Label (Detail)"]`.
   - Never embed HTML tags (`<br>`, `<b>`) inside Mermaid labels.
6. **Repository isolation**:
   - Guides under `ComputerScienceGuide/` must stay strictly self-contained and general—never reference personal portfolio repos (`build-once-spa-platform`, `shared-browser-client-components`, `best-media-software-system-ever`).
7. **Centered hero & `<kbd>` tab bar order**:
   - Place `# Title` first inside `<div align="center">`, followed by optional subtitle/badges, with `<kbd>` quick-nav tabs at the bottom of `<div align="center">` (never above `# Title`). Verify via `python3 <installed-skills-dir>/oss-docs-and-demos/scripts/audit_doc_hero.py`.

## 3. Cross-Guide Parity Workflow

When asked to bring Guide B to parity with Guide A:
1. Run `audit_guide.py` on both Guide A (baseline) and Guide B (target).
2. Diff structural dimensions: definition pairing, symbol/pronunciation table, Mermaid clarity, concrete worked examples, failure-mode/boundary-bug callouts, and drills.
3. Present a crisp gap list or apply edits directly in logical sections, then re-run `audit_guide.py` (and any Jest/TS guide tests in `ComputerScienceGuide/__tests__/`).
