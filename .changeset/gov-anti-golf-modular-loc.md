---
"@build-once-spa/governance": minor
---

Add zero-dependency 3-layer anti-golfing enforcement inside `@build-once-spa/governance`:
- **Layer C + Layer B metric (`modularLoc.ts`)**: `countModularLoc` excluding contiguous leading `import` declarations and `/** ... */` JSDoc blocks, `countLogicalAstLoc` for formatting-invariant AST counting, and `computeFileLocMetric` (`effectiveLoc = max(modularLoc, logicalAstLoc)`).
- **Layer A (`antiGolfCheck.ts`)**: Deterministic AST checks (`MULTI_STMT_LINE`, `THROWAWAY_TUPLE_DESTRUCTURE`, `MAX_LINE_LENGTH`, `CRAMPED_BLOCK_OR_LITERAL`, `DEAD_VOID_OR_TRUTHY_FALLBACK`) wired via `lint.readability.antiGolf` (`warn` | `error` | `off`) and `RFC-001-LOSSLESS-MODULAR-DECOMPOSITION` remediation hints.
- **Layer B formatter (`codeFormatEngine.ts`, `build-once-gov format`)**: Zero-dep `ts.LanguageService` + safe AST expansion formatter with `--check` and `--write` CLI modes.
