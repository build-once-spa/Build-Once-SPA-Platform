import { createHash } from 'node:crypto';
import type {
  ComposeContextResult,
  ComposeErrorCode,
  ResolvedAiContextComposeConfig,
} from './types.ts';

const WORKSTATION_PATH_RE = /(?:\/Users\/[A-Za-z0-9._-]+|\/home\/[A-Za-z0-9._-]+|[A-Za-z]:\\Users\\[A-Za-z0-9._-]+)/g;

/** Replaces workstation home directory prefixes (`/Users/<name>`, `/home/<name>`, `C:\Users\<name>`) with `~`. */
export const sanitizeWorkstationPaths = (value: string): string => value.replace(WORKSTATION_PATH_RE, '~');

/** Computes a lowercase hex SHA-256 digest of `value`. */
export const sha256Hex = (value: string): string => createHash('sha256').update(value, 'utf8').digest('hex');

/** Builds a fail-closed `ComposeContextResult` with empty manifest and gate evidence. */
export const buildComposeErrorResult = (
  resolved: Pick<ResolvedAiContextComposeConfig, 'output' | 'manifest' | 'title'>,
  dryRun: boolean,
  errorCode: ComposeErrorCode,
  message: string,
  exitCode: 1 | 2,
): ComposeContextResult => ({
  ok: false,
  exitCode,
  statusCode: exitCode === 2 ? 400 : 422,
  message,
  errorCode,
  outputPath: resolved.output,
  manifestPath: resolved.manifest,
  written: false,
  dryRun,
  markdown: '',
  manifest: {
    schemaVersion: '1.0',
    title: resolved.title,
    outputPath: sanitizeWorkstationPaths(resolved.output),
    manifestPath: sanitizeWorkstationPaths(resolved.manifest),
    outputBytes: 0,
    outputSha256: sha256Hex(''),
    sources: [],
    counts: {
      sources: 0,
      registryRules: 0,
      rfcActiveRules: 0,
      rfcAliases: 0,
      resolvedTotal: 0,
    },
    gateEvidence: {
      selfCheckPassed: false,
      privacyScanPassed: false,
      missingSources: [],
      hashMismatches: [],
      shortResolutions: [],
    },
  },
  verification: {
    ok: false,
    exitCode,
    missingSources: [],
    hashMismatches: [],
    shortResolutions: [],
    unsafeFindings: [],
    summary: message,
  },
});
