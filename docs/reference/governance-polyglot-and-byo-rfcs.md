<div align="center">

# Governance: Polyglot `[0, 1]` Typing Topology, SARIF 2.1.0 & Bring Your Own RFCs

**Multi-language strictness dial (`typescript`, `javascript`, `python`, `csharp-aspnet`, `cpp`), external SARIF 2.1.0 ingestion, 4 RFC manifest injection modes, and the complete `rfc-manifest.json` schema data contract.**

[![RFC-001 §10.10](https://img.shields.io/badge/RFC--001-10.10_Data_Contract-22c55e.svg)](#rfc-manifestjson-schema-data-contract)
[![SARIF 2.1.0](https://img.shields.io/badge/SARIF-2.1.0_Ingestion-0ea5e9.svg)](#typing-strictness--sarif-data-contract)

**Jump to:** [**← Governance Hub**](../../packages/governance/README.md) · [**Polyglot Matrix →**](#supported-language-runtime-matrix-target) · [**Typing Topology & SARIF →**](#typing-strictness--sarif-data-contract) · [**Bring Your Own RFCs →**](#bring-your-own-rfcs-swapping-out-rfc-docs) · [**`rfc-manifest.json` Schema →**](#rfc-manifestjson-schema-data-contract)

</div>

---

## Polyglot `(language, runtime)` Matrix, Continuous `[0, 1]` Typing Topology & SARIF 2.1.0

> **Plain-English Analogy:** Traditional linters act like an **all-or-nothing light switch**: either you turn strict mode OFF for an entire legacy repo, or you turn it ON and get buried under 4,000 errors overnight. A **Continuous `[0, 1]` Typing Topology** acts like a **dimmer switch per room**: legacy folders (`src/legacy/**`) stay calm at `0.25`, new/modified files automatically ratchet up to `newCodeFloor: 0.80`, and `previewHorizon: 0.15` prints non-blocking lookahead warnings showing which rules will turn on at the next dial notch. Pair it with **`--sarif-in`** (Static Analysis Results Interchange Format spoken by `mypy`, `pyright`, `ruff`, Roslyn, `clang-tidy`, `cppcheck`, and `eslint`) to unify polyglot CI under one `0–100` scorecard.

### Supported `(language, runtime)` Matrix (`target`)

| `target.language` | Default `target.runtime` | Supported `target.runtime` Values | Native Built-In Monotone Rules (`tau in (0, 1]`) |
| :--- | :--- | :--- | :--- |
| **`typescript`** *(default)* | `browser-modern` | `browser-modern`, `browser-es2017-tv`, `node-esm`, `react`, `vue`, `angular`, `multi-framework-migration` | `eval` (`0.10`), empty `catch` (`0.20`), `@ts-nocheck` (`0.35`), exported untyped `fn` (`0.55`), `: any`/`as any` (`0.70`), `as unknown as` (`0.85`), `@ts-ignore`/`@ts-expect-error` (`0.95`) |
| **`javascript`** | `browser-modern` | `browser-modern`, `node-esm`, `legacy-mixed` | `eval`/`new Function` (`0.10`), empty `catch` (`0.20`), `@ts-nocheck` (`0.35`) |
| **`python`** | `cpython-3.12` | `cpython-3.12`, `pypy`, `django-web`, `fastapi`, `data-ml-pipeline`, `uv-ruff-strict` | `eval`/`exec`/`pickle.loads` (`0.15`), bare `except:` (`0.35`), untyped public `def` (`0.65`), `# type: ignore` (`0.90`) |
| **`csharp-aspnet`** | `dotnet-webapi` | `dotnet-webapi`, `nservicebus-worker`, `legacy-mvc` | empty `catch (Exception) {}` (`0.15`), raw SQL concat (`0.25`), `.Result`/`.Wait()` (`0.50`), `async void` (`0.65`), `public dynamic` (`0.85`) |
| **`cpp`** | `native-desktop` | `native-desktop`, `game-recomp`, `embedded` | `gets`/`strcpy`/`sprintf` (`0.10`), silent `catch (...) {}` (`0.25`), `#pragma warning(disable:...)` (`0.60`), `// TODO`/`// STUB` (`0.80`) |

### Typing Strictness & SARIF Data Contract

| Field / Flag | Type | Default | Semantics |
| :--- | :--- | :--- | :--- |
| `target.language` / `--language` | `TargetLanguage` | `'typescript'` | Selects active polyglot rule subset (`typescript \| javascript \| python \| csharp-aspnet \| cpp`). |
| `target.runtime` / `--runtime` | `TargetRuntime` | Per-language default | Validated against `SUPPORTED_RUNTIMES_BY_LANGUAGE[language]` (mismatches fail fast with `400`). |
| `typingStrictness` / `--typing-strictness` | `number \| 'permissive' \| 'gradual' \| 'strict' \| TypingTopologySpec` | `1.0` (`'strict'`) | Scalar in `[0, 1]`, alias (`0.0` / `0.5` / `1.0`), or spatial zone topology. Rules with `tau <= effectiveLevel` block (`MUST`). |
| `typingStrictness.zones[]` | `{ match: string; level: number }[]` | `[]` | Most-specific glob wins per file (e.g., `src/legacy/**` at `0.25`, `src/legacy/payments/**` at `0.90`). |
| `typingStrictness.newCodeFloor` | `number` (`[0, 1]`) | `0` | Ratchet applied to changed PR files: `effectiveLevel = Math.max(zoneLevel, newCodeFloor)`. |
| `typingStrictness.previewHorizon` | `number` (`[0, 1]`) | `0` | Emits non-blocking `[Lookahead Preview]` `SHOULD` warnings (`penalty: 0`) for rules in `(effectiveLevel, effectiveLevel + previewHorizon]`. |
| `sarifIn` / `--sarif-in <paths>` | `readonly string[]` | `[]` | Ingests external **SARIF 2.1.0** files (`mypy`, `pyright`, `ruff`, Roslyn `/p:ErrorLog`, `clang-tidy`, `cppcheck`, `eslint`) into `runRfcScore` (`error` → `MUST`, `warning` → `SHOULD`, `note` → `MAY`). |

```ts
import { defineGovernanceConfig } from '@build-once-spa/governance';

export default defineGovernanceConfig({
  target: { language: 'python', runtime: 'fastapi' },
  typingStrictness: {
    default: 0.5,
    zones: [{ match: 'legacy/**', level: 0.2 }, { match: 'services/billing/**', level: 0.95 }],
    newCodeFloor: 0.75,
    previewHorizon: 0.15,
  },
});
```

---

## Bring Your Own RFCs (Swapping Out RFC Docs)

`@build-once-spa/governance` never locks you into `bbcawodu/engineering-rfcs`. `loadRfcManifest` (`src/rfc/rfcManifestLoader.ts`) resolves your executable rule manifest in deterministic precedence order (**`--rfc-source` / `RFC_SOURCE` > `--rfc-repo` / `RFC_REPO` + `--ref` / `RFC_REF` > `build-once-spa.config.ts` > `DEFAULT_RFC_SOURCE_CONFIG`**) with built-in offline fallback (`FM-4`) and immutable-ref enforcement (`FM-1`).

### 4 Supported RFC Injection Modes

1. **Custom Public or Org GitHub Repository (`build-once-spa.config.ts`):** Set `rfcScore: { rfcRepo: 'acme-corp/engineering-rfcs', rfcRef: 'v1.4.0', manifestPath: 'rules/rfc-manifest.json', failUnder: 90, warnUnder: 95 }`.
2. **Private GitHub Enterprise / Internal Artifact Mirror (`rawBaseUrl` + `manifestPath`):**
   ```bash
   npx build-once-gov rfc-score --root . --rfc-repo platform-eng/architecture-rfcs --ref v3.2.0 --raw-base-url https://git.corp.internal/raw --manifest-path standards/rfc-manifest.json --strict-remote
   ```
3. **Local Repo File or Air-Gapped CI (`--rfc-source` / `RFC_SOURCE`, zero network calls):**
   ```bash
   RFC_SOURCE=./org-rfcs/rfc-manifest.json npx build-once-gov rfc-score --root . --base origin/main
   ```
4. **Reusable GitHub Actions Workflow (`reusable-rfc-compliance.yml`):** Pass `with: { rfc-repo: acme-corp/engineering-rfcs, rfc-ref: v1.4.0, fail-under: 85, warn-under: 95 }`.

---

## `rfc-manifest.json` Schema Data Contract

Source-verified against `RfcManifest`, `RfcManifestThresholds`, and `RfcRuleSpec` (`src/rfc/rfcScoreTypes.ts`).

### Top-Level Manifest Fields (`RfcManifest`)

| Field | Type | Required | Default | Semantics |
| :--- | :--- | :---: | :--- | :--- |
| `schemaVersion` | `string` | No | `'1.0'` | Schema contract version string. |
| `version` | `string` | No | `'unknown'` | Human-readable release tag (e.g. `'v2.26'`), stamped into scorecards and SARIF reports. |
| `name` | `string` | No | `'Custom RFC Manifest'` | Display name of your organization's RFC suite. |
| `description` / `homepage` | `string` | No | `undefined` | Optional summary and link to your internal RFC portal. |
| `defaultThresholds.failUnder` | `number` | No | `85` | Score (`0–100`) below which `rfc-score` fails (`exit 422`); overridable via CLI/config. |
| `defaultThresholds.warnUnder` | `number` | No | `95` | Score below which `rfc-score` reports `warn` while passing `>= failUnder`. |
| `defaultThresholds.failOnMust` | `boolean` | No | `true` | When `true`, any deterministic `tier: 'MUST'` violation fails the gate regardless of score. |
| `rules` | `readonly RfcRuleSpec[]` | **Yes** | — | Required non-empty array of canonical active/deprecated executable rules. |
| `ruleAliases` | `readonly RfcRuleAlias[]` | No | `undefined` | Compatibility map for retired IDs: `{ id, canonicalId, since, retiredIn, reason, owner, reviewBy?, expiresAt? }`. Aliases resolve to one canonical active rule, never score independently, and cannot collide with active IDs or reuse retired IDs. |

### Per-Rule Fields (`rules[]` — `RfcRuleSpec`)

| Field | Type | Required | Description & Allowed Values |
| :--- | :--- | :---: | :--- |
| `id` | `string` | **Yes** | Unique rule ID reported in SARIF & scorecards (e.g. `ACME-001-NO-ANY`). |
| `rfc` / `section` / `title` / `docUrl` | `string` | **Yes** | Parent RFC key, clause label, concise title, and direct link to governing clause. |
| `tier` | `'MUST' \| 'SHOULD' \| 'MAY'` | **Yes** | RFC 2119 severity. Deterministic `MUST` rules block unless `--warn-only` is set. |
| `weight` | `number` | **Yes** | Bounded penalty points subtracted per triggered rule. |
| `appliesTo` / `exclude` | `readonly string[]` | Yes / No | Glob patterns (`**`, `*`, `?`) scoping evaluated and excluded files. |
| `engine` | `'ast' \| 'file-metric' \| 'pattern' \| 'graph' \| 'semantic'` | **Yes** | Deterministic engines or strictly non-blocking advisory (`semantic`, `--ai-advisory`, `FM-2`). |
| `astRule` | `string` | `engine: 'ast'` | `'no-any' \| 'no-ts-suppression' \| 'no-double-cast' \| 'no-platform-leak' \| 'selector-only-state' \| 'no-empty-catch' \| 'no-controller-env' \| 'semantic-readability'`. |
| `metric` / `threshold` | `'max-loc' \| 'max-words'` / `number` | `engine: 'file-metric'` | Line count (`max-loc`) or whitespace-delimited word count (`max-words`) ceiling. |
| `pattern` | `string` | `engine: 'pattern'` | JavaScript RegExp source compiled with `'gm'` flags and tested line-by-line. |
| `graphRule` | `'no-cycles'` | `engine: 'graph'` | Enforces strictly acyclic module and workspace package dependency graphs (DAG). |
| `rubric` | `string` | `engine: 'semantic'` | Advisory prompt evaluated only when `--ai-advisory` is enabled (`0` penalty). |
| `why` / `fixSuggestion` | `string` | **Yes** | Plain-language rationale and actionable remediation printed in PR comments and SARIF. |
| `lifecycle` | `'active' \| 'deprecated'` | No | Defaults to `active`. Deprecated rules require `deprecation: { since, reason, owner, supersededBy?, reviewBy?, expiresAt? }`; expired metadata fails validation. |

```json
{
  "schemaVersion": "1.1",
  "version": "v1.1.0",
  "name": "Acme Engineering Standards",
  "defaultThresholds": { "failUnder": 85, "warnUnder": 95, "failOnMust": true },
  "rules": [{
    "id": "ACME-001-NO-ANY", "rfc": "ACME-001", "section": "Section 2.1", "title": "Forbid explicit TypeScript any",
    "docUrl": "https://git.corp.internal/acme/rfcs/blob/v1.1.0/acme-001.md#21", "tier": "MUST", "weight": 15,
    "appliesTo": ["src/**/*.ts"], "exclude": ["**/*.d.ts", "**/__tests__/**"], "engine": "ast", "astRule": "no-any",
    "why": "Explicit any disables compile-time contract validation.",
    "fixSuggestion": "Use unknown plus a runtime type guard or an explicit interface."
  }],
  "ruleAliases": [{
    "id": "ACME-001-OLD-ANY", "canonicalId": "ACME-001-NO-ANY", "since": "v1.1.0", "retiredIn": "v1.1.0",
    "reason": "Renamed for clarity while preserving the obligation.", "owner": "platform-team", "expiresAt": "2027-12-31"
  }]
}
```

**Valid vs invalid migrations:** Valid: `ACME-001-OLD-ANY` disappears from `rules[]`, resolves to `ACME-001-NO-ANY` through `ruleAliases`, and is scored once. Invalid: keeping both IDs in `rules[]`, pointing an alias at another alias or missing rule, reusing a retired ID, or omitting owner/expiry metadata. Verify with `build-once-gov rfc-rules validate --rfc-source <manifest> --check-references`; historical changelogs, post-mortems, archives, and immutable pinned links are exempt from active-reference findings.

---

## Where to Go Next

- Governance hub & CLI quickstart: [`../../packages/governance/README.md`](../../packages/governance/README.md)
- Full `GovernanceConfig` schema & presets: [`./governance-config-contract.md`](./governance-config-contract.md)
