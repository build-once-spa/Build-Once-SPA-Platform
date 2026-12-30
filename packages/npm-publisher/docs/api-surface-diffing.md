# API Surface Diffing & SemVer Compliance (`schemaVersion: 1.0.0`)

`@build-once-spa/npm-publisher` provides deterministic `.d.ts` API surface extraction, breaking-change classification, and a fail-closed SemVer compliance gate for multi-package TypeScript libraries.

## Why It Exists

Manual SemVer bumps miss subtle `.d.ts` contract breaks—such as narrowing an optional parameter to required, removing an interface property, or changing a return type. `api-diff` and `check-semver` automate declaration comparison before `npm publish` runs.

## Classification Rules

| Change | Classified Bump | Breaking |
| :--- | :--- | :--- |
| Removed public export (`function`, `class`, `interface`, `type`, `const`, `enum`) | `major` | Yes |
| Export kind changed (e.g. `function` -> `const`) | `major` | Yes |
| Function parameter removed, required parameter added, or parameter/return type changed | `major` | Yes |
| Interface/class/type member removed, `readonly` changed, or required member added | `major` | Yes |
| New public export added | `minor` | No |
| Optional function parameter or optional interface/type member added | `minor` | No |
| Required parameter or member widened to optional | `minor` | No |
| Comments, whitespace, or declaration ordering changes only | `none` | No |

`@deprecated` JSDoc tags on exported declarations are extracted deterministically into `deprecations[]` (`{ symbol, reason }`).

## Programmatic API

```ts
import {
  diffApiSurface,
  evaluateSemverCompliance,
  extractApiSurface,
} from '@build-once-spa/npm-publisher';

const before = extractApiSurface({ dtsContent: beforeDts, entryFile: 'dist/index.d.ts' });
const after = extractApiSurface({ dtsContent: afterDts, entryFile: 'dist/index.d.ts' });
const diff = diffApiSurface(before, after);

const compliance = evaluateSemverCompliance({
  baseVersion: '1.2.0',
  proposedVersion: '1.2.1',
  diff,
  // Optional: waiverReason: 'Approved pre-1.0 hotfix (#412)'
});
```

## CLI Usage & Exit Codes

```bash
# 1. Inspect API surface diff and fail (exit 1 / code 422) on breaking changes
npx build-once-spa-publish api-diff \
  --before dist-prev/index.d.ts \
  --after dist/index.d.ts \
  --fail-on-breaking

# 2. Enforce SemVer compliance against package.json (or --proposed-version)
npx build-once-spa-publish check-semver \
  --before dist-prev/index.d.ts \
  --after dist/index.d.ts \
  --base-version 1.2.0 \
  --package-dir .
```

- **Fail-closed default:** `check-semver` returns `ok: false` (`422 SEMVER_COMPLIANCE_FAILED`, exit `1`) whenever `actualBump < requiredBump`, unless a non-empty `--waiver <reason>` is explicitly supplied.
- **Typed errors:** Invalid `.d.ts` input throws `ApiSurfaceError('INVALID_DTS_INPUT')` (`422`); malformed SemVer strings throw `ApiSurfaceError('INVALID_SEMVER_VERSION')` (`422`).
- **Schema stability:** All outputs include `schemaVersion: '1.0.0'` and sort exports, changes, and deprecations in deterministic ASCII order.
