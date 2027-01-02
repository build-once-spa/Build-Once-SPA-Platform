import {
  DEFAULT_TARGET_RUNTIME_BY_LANGUAGE,
  RFC_POLYGLOT_DOC,
  SUPPORTED_RUNTIMES_BY_LANGUAGE,
  WEB_AND_PYTHON_TYPING_RULES,
  isSupportedRuntimeForLanguage,
  resolveTargetSpec,
} from './targetMatrix.ts';
import type { PolyglotTypingRule } from './types.ts';

export {
  DEFAULT_TARGET_RUNTIME_BY_LANGUAGE,
  SUPPORTED_RUNTIMES_BY_LANGUAGE,
  isSupportedRuntimeForLanguage,
  resolveTargetSpec,
};

/** Monotone C#/ASP.NET and C++ rules ordered by activation threshold `tau in (0, 1]`. */
export const DOTNET_AND_CPP_TYPING_RULES: readonly PolyglotTypingRule[] = [
  {
    id: 'POLY-CS-NO-EMPTY-CATCH', rfc: 'RFC-003', section: '§2.6', languages: ['csharp-aspnet'],
    extensions: ['.cs'], tau: 0.15,
    title: 'Forbid silent empty catch (Exception) blocks in C#',
    pattern: /catch\s*\(\s*Exception\b[^)]*\)\s*\{\s*\}/,
    why: 'Swallowing System.Exception suppresses unhandled faults and corrupts worker state.',
    fixSuggestion: 'Log structured telemetry via ILogger and rethrow or map to a domain error.',
    docUrl: RFC_POLYGLOT_DOC, weight: 12,
  },
  {
    id: 'POLY-CS-NO-RAW-SQL-CONCAT', rfc: 'RFC-003', section: '§2.6', languages: ['csharp-aspnet'],
    extensions: ['.cs'], tau: 0.25,
    title: 'Forbid raw string-concatenated SQL queries in C#',
    pattern: /(?:SELECT|INSERT|UPDATE|DELETE)\b[^;\n]*["']\s*\+/,
    why: 'String-concatenated SQL queries introduce SQL injection vulnerabilities.',
    fixSuggestion: 'Use parameterized queries (SqlParameter, Dapper, or EF Core interpolation).',
    docUrl: RFC_POLYGLOT_DOC, weight: 15,
  },
  {
    id: 'POLY-CS-NO-SYNC-OVER-ASYNC', rfc: 'RFC-003', section: '§2.6', languages: ['csharp-aspnet'],
    extensions: ['.cs'], tau: 0.5,
    title: 'Forbid sync-over-async .Result and .Wait() blocking calls',
    pattern: /\.(?:Result\b|Wait\s*\(\s*\))/,
    why: 'Blocking on Tasks starves the ASP.NET thread pool and causes production deadlocks.',
    fixSuggestion: 'Propagate async/await cleanly up the call stack.',
    docUrl: RFC_POLYGLOT_DOC, weight: 10,
  },
  {
    id: 'POLY-CS-NO-ASYNC-VOID', rfc: 'RFC-003', section: '§2.6', languages: ['csharp-aspnet'],
    extensions: ['.cs'], tau: 0.65,
    title: 'Forbid async void methods outside event handlers',
    pattern: /\basync\s+void\b/,
    why: 'Exceptions thrown inside async void crash the host process instead of faulting a Task.',
    fixSuggestion: 'Return Task (or ValueTask) so callers and NServiceBus handlers can await faults.',
    docUrl: RFC_POLYGLOT_DOC, weight: 10,
  },
  {
    id: 'POLY-CS-NO-PUBLIC-DYNAMIC', rfc: 'RFC-001', section: '§10.4', languages: ['csharp-aspnet'],
    extensions: ['.cs'], tau: 0.85,
    title: 'Forbid dynamic on public C# API boundaries',
    pattern: /\bpublic\s+(?:static\s+|virtual\s+|async\s+)?dynamic\b/,
    why: 'Public dynamic types bypass Roslyn compile-time verification for all API consumers.',
    fixSuggestion: 'Replace dynamic with a strongly typed DTO, record, or generic interface.',
    docUrl: RFC_POLYGLOT_DOC, weight: 8,
  },
  {
    id: 'POLY-CPP-NO-UNSAFE-CSTR', rfc: 'RFC-003', section: '§2.6', languages: ['cpp'],
    extensions: [
      '.c',
      '.cc',
      '.cpp',
      '.cxx',
      '.h',
      '.hpp',
    ], tau: 0.1,
    title: 'Forbid unbounded C-string calls (gets, strcpy, sprintf)',
    pattern: /\b(?:gets|strcpy|sprintf)\s*\(/,
    why: 'Unbounded C-string operations cause stack/heap buffer overflows.',
    fixSuggestion: 'Use std::string, std::string_view, std::format, or bounded snprintf.',
    docUrl: RFC_POLYGLOT_DOC, weight: 15,
  },
  {
    id: 'POLY-CPP-NO-SILENT-CATCH-ALL', rfc: 'RFC-003', section: '§2.6', languages: ['cpp'],
    extensions: ['.cc', '.cpp', '.cxx', '.h', '.hpp'], tau: 0.25,
    title: 'Forbid silent catch (...) {} handlers in C++',
    pattern: /catch\s*\(\s*\.\.\.\s*\)\s*\{\s*\}/,
    why: 'Silent catch-all blocks mask memory, invariant, and runtime failures.',
    fixSuggestion: 'Catch const std::exception& explicitly, log context, and recover or rethrow.',
    docUrl: RFC_POLYGLOT_DOC, weight: 12,
  },
  {
    id: 'POLY-CPP-NO-WARNING-DISABLE', rfc: 'RFC-001', section: '§10.4', languages: ['cpp'],
    extensions: [
      '.c',
      '.cc',
      '.cpp',
      '.cxx',
      '.h',
      '.hpp',
    ], tau: 0.6,
    title: 'Forbid #pragma warning(disable:...) suppressions',
    pattern: /#\s*pragma\s+warning\s*\(\s*disable\s*:/,
    why: 'Disabling compiler diagnostics hides undefined behavior and narrowing bugs.',
    fixSuggestion: 'Fix the underlying diagnostic or scope tightly with documented push/pop.',
    docUrl: RFC_POLYGLOT_DOC, weight: 8,
  },
  {
    id: 'POLY-CPP-NO-STUB-TODO', rfc: 'RFC-004', section: '§3.6', languages: ['cpp'],
    extensions: [
      '.c',
      '.cc',
      '.cpp',
      '.cxx',
      '.h',
      '.hpp',
    ], tau: 0.8,
    title: 'Forbid unimplemented TODO/STUB markers in production C++',
    pattern: /\/\/\s*(?:TODO|STUB)\b/,
    why: 'Unimplemented stubs ship broken code paths in native binaries and recompilation targets.',
    fixSuggestion: 'Complete the implementation or track follow-up work in a linked issue.',
    docUrl: RFC_POLYGLOT_DOC, weight: 8,
  },
];

/** Complete monotone polyglot rule filtration ordered by activation threshold `tau in (0, 1]`. */
export const POLYGLOT_TYPING_RULES: readonly PolyglotTypingRule[] = [
  ...WEB_AND_PYTHON_TYPING_RULES,
  ...DOTNET_AND_CPP_TYPING_RULES,
];
