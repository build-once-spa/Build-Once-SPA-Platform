import { SYSTEM_CHROME_CANDIDATES } from '@build-once-spa/docs-tooling/pdf';

/** Cost, space, and time guardrails for Tier 2 portable PDF generation alongside Markdown. */
export interface RenderPdfLimits {
  readonly maxSourceBytes: number;
  readonly timeoutMs: number;
}

/** Default size and execution timeout limits for portable Markdown-to-PDF rendering. */
export const DEFAULT_PDF_LIMITS: RenderPdfLimits = Object.freeze({
  maxSourceBytes: 256 * 1024,
  timeoutMs: 15_000,
});

/** Resolves ordered Chrome/Chromium executable candidates from environment and system defaults. */
export const resolveChromeCandidates = (
  env: Readonly<Record<string, string | undefined>> = process.env,
): ReadonlyArray<string> => {
  const override = env['CHROME_PATH']?.trim();
  return override ? [override, ...SYSTEM_CHROME_CANDIDATES] : SYSTEM_CHROME_CANDIDATES;
};
