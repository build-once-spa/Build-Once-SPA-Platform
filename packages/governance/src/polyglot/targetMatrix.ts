import { DEFAULT_RFC_DOC_URLS } from '#config/defaults/governanceDefaults.ts';
import type {
  PolyglotTypingRule,
  ResolvedTargetSpec,
  TargetLanguage,
  TargetRuntime,
  TargetSpec,
} from './types.ts';

export const RFC_POLYGLOT_DOC = DEFAULT_RFC_DOC_URLS.polyglotTyping;

/** Default runtime chosen for each language when `target.runtime` is omitted. */
export const DEFAULT_TARGET_RUNTIME_BY_LANGUAGE: Readonly<Record<TargetLanguage, TargetRuntime>> = {
  typescript: 'browser-modern',
  javascript: 'browser-modern',
  python: 'cpython-3.12',
  'csharp-aspnet': 'dotnet-webapi',
  cpp: 'native-desktop',
};

/** Validated matrix of supported runtimes per target language. */
export const SUPPORTED_RUNTIMES_BY_LANGUAGE: Readonly<Record<TargetLanguage, readonly TargetRuntime[]>> = {
  typescript: ['browser-modern', 'browser-es2017-tv', 'node-esm', 'react', 'vue', 'angular', 'multi-framework-migration'],
  javascript: ['browser-modern', 'node-esm', 'legacy-mixed'],
  python: ['cpython-3.12', 'pypy', 'django-web', 'fastapi', 'data-ml-pipeline', 'uv-ruff-strict'],
  'csharp-aspnet': ['dotnet-webapi', 'nservicebus-worker', 'legacy-mvc'],
  cpp: ['native-desktop', 'game-recomp', 'embedded'],
};

/** Checks whether a runtime identifier is valid for the specified target language. */
export const isSupportedRuntimeForLanguage = (language: TargetLanguage, runtime: string): runtime is TargetRuntime => {
  return SUPPORTED_RUNTIMES_BY_LANGUAGE[language].some((item) => item === runtime);
};

/** Resolves and validates a partial `{ language, runtime }` target specification. */
export const resolveTargetSpec = (input?: TargetSpec): ResolvedTargetSpec => {
  const language: TargetLanguage = input?.language ?? 'typescript';
  const runtime = input?.runtime ?? DEFAULT_TARGET_RUNTIME_BY_LANGUAGE[language];

  if (!isSupportedRuntimeForLanguage(language, runtime)) {
    const allowed = SUPPORTED_RUNTIMES_BY_LANGUAGE[language].join(', ');
    throw new Error(`Unsupported runtime "${runtime}" for language "${language}". Allowed: ${allowed}.`);
  }

  return { language, runtime };
};

/** Monotone TypeScript, JavaScript, and Python rules ordered by activation threshold `tau in (0, 1]`. */
export const WEB_AND_PYTHON_TYPING_RULES: readonly PolyglotTypingRule[] = [
  {
    id: 'POLY-TS-NO-EVAL', rfc: 'RFC-003', section: '§2.6', languages: ['typescript', 'javascript'],
    extensions: ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs'], tau: 0.1,
    title: 'Forbid dynamic eval() and new Function()',
    pattern: /\b(?:eval\s*\(|new\s+Function\s*\()/,
    why: 'Dynamic code execution breaks CSP hardening and enables injection attacks.',
    fixSuggestion: 'Replace eval/new Function with explicit static dispatch or a safe parser.',
    docUrl: RFC_POLYGLOT_DOC, weight: 15,
  },
  {
    id: 'POLY-TS-NO-EMPTY-CATCH', rfc: 'RFC-003', section: '§2.6', languages: ['typescript', 'javascript'],
    extensions: ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs'], tau: 0.2,
    title: 'Forbid silent empty catch blocks',
    pattern: /catch\s*(?:\([^)]*\))?\s*\{\s*\}/,
    why: 'Empty catch blocks swallow operational failures and mask production incidents.',
    fixSuggestion: 'Log structured context, handle the recovery path, or rethrow.',
    docUrl: RFC_POLYGLOT_DOC, weight: 10,
  },
  {
    id: 'POLY-TS-NO-TS-NOCHECK', rfc: 'RFC-001', section: '§10.4', languages: ['typescript', 'javascript'],
    extensions: ['.ts', '.tsx', '.js', '.jsx'], tau: 0.35,
    title: 'Forbid file-wide ts-nocheck directives',
    pattern: /[@]ts-nocheck\b/,
    why: 'File-wide ts-nocheck disables static verification across the entire module.',
    fixSuggestion: 'Remove the ts-nocheck directive and narrow types explicitly or lower the zone level temporarily.',
    docUrl: RFC_POLYGLOT_DOC, weight: 12,
  },
  {
    id: 'POLY-TS-EXPORT-RETURN-TYPE', rfc: 'RFC-001', section: '§7.5', languages: ['typescript'],
    extensions: ['.ts', '.tsx'], tau: 0.55,
    title: 'Require explicit return types on exported TypeScript functions',
    pattern: /^export\s+(?:async\s+)?function\s+[A-Za-z0-9_$]+\s*\([^)]*\)\s*\{/,
    why: 'Explicit return types stabilize public module contracts and accelerate typechecking.',
    fixSuggestion: 'Annotate the exported function return type explicitly.',
    docUrl: RFC_POLYGLOT_DOC, weight: 6,
  },
  {
    id: 'POLY-TS-NO-EXPLICIT-ANY', rfc: 'RFC-001', section: '§10.4', languages: ['typescript'],
    extensions: ['.ts', '.tsx'], tau: 0.7,
    title: 'Forbid explicit any annotations and casts',
    pattern: /(?::\s*any\b|\bas\s+any\b)/,
    why: 'Explicit any bypasses compiler guarantees across downstream callers.',
    fixSuggestion: 'Replace any with unknown and narrow using a runtime type guard.',
    docUrl: RFC_POLYGLOT_DOC, weight: 12,
  },
  {
    id: 'POLY-TS-NO-DOUBLE-CAST', rfc: 'RFC-001', section: '§10.4', languages: ['typescript'],
    extensions: ['.ts', '.tsx'], tau: 0.85,
    title: 'Forbid unsafe double-cast (as unknown as)',
    pattern: /\bas\s+unknown\s+as\b/,
    why: 'Double casts erase structural assignability checks and hide schema drift.',
    fixSuggestion: 'Use a runtime parser or type predicate instead of as unknown as.',
    docUrl: RFC_POLYGLOT_DOC, weight: 10,
  },
  {
    id: 'POLY-TS-NO-TS-SUPPRESS', rfc: 'RFC-001', section: '§10.4', languages: ['typescript'],
    extensions: ['.ts', '.tsx'], tau: 0.95,
    title: 'Forbid ts-ignore and ts-expect-error suppressions',
    pattern: /[@]ts-(?:ignore|expect-error)\b/,
    why: 'Inline TS suppressions conceal type mismatches that regress during refactors.',
    fixSuggestion: 'Resolve the underlying type mismatch instead of suppressing the compiler.',
    docUrl: RFC_POLYGLOT_DOC, weight: 10,
  },
  {
    id: 'POLY-PY-NO-UNSAFE-EXEC', rfc: 'RFC-003', section: '§2.6', languages: ['python'],
    extensions: ['.py'], tau: 0.15,
    title: 'Forbid eval(), exec(), and untrusted pickle.loads()',
    pattern: /(?:\b(?:eval|exec)\s*\(|pickle\.loads\s*\()/,
    why: 'Arbitrary code execution and pickle deserialization create critical RCE surfaces.',
    fixSuggestion: 'Use ast.literal_eval, json.loads, or explicit schema parsers.',
    docUrl: RFC_POLYGLOT_DOC, weight: 15,
  },
  {
    id: 'POLY-PY-NO-BARE-EXCEPT', rfc: 'RFC-003', section: '§2.6', languages: ['python'],
    extensions: ['.py'], tau: 0.35,
    title: 'Forbid bare except: clauses in Python',
    pattern: /^\s*except\s*:/,
    why: 'Bare except catches SystemExit and KeyboardInterrupt and hides operational bugs.',
    fixSuggestion: 'Catch a specific exception type (e.g., except ValueError as exc:).',
    docUrl: RFC_POLYGLOT_DOC, weight: 10,
  },
  {
    id: 'POLY-PY-UNTYPED-PUBLIC-DEF', rfc: 'RFC-001', section: '§10.4', languages: ['python'],
    extensions: ['.py'], tau: 0.65,
    title: 'Require PEP-484 return annotations on public Python functions',
    pattern: /^def\s+[a-zA-Z][a-zA-Z0-9_]*\s*\([^)]*\)\s*:/,
    why: 'Typed public boundaries enable mypy/pyright verification across services and pipelines.',
    fixSuggestion: 'Add explicit parameter and -> return type annotations.',
    docUrl: RFC_POLYGLOT_DOC, weight: 8,
  },
  {
    id: 'POLY-PY-NO-TYPE-IGNORE', rfc: 'RFC-001', section: '§10.4', languages: ['python'],
    extensions: ['.py'], tau: 0.9,
    title: 'Forbid # type: ignore suppressions in strict Python zones',
    pattern: /#\s*type:\s*ignore\b/,
    why: 'Broad # type: ignore comments mask static type regressions.',
    fixSuggestion: 'Fix the annotated type or narrow with typing.TypeGuard / isinstance.',
    docUrl: RFC_POLYGLOT_DOC, weight: 8,
  },
];
