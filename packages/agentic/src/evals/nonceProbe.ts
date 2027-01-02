import type {
  EvalHarnessId,
  HeadlessHarnessRunner,
  NonceProbeReport,
  NonceProbeTrial,
} from './types.ts';

const sanitizeDiagnostic = (raw: string): string =>
  raw
    .replace(/(?:\/Users\/|\/home\/|[A-Za-z]:\\Users\\)[^\s'"`)]+/g, '<redacted-path>')
    .replace(/(?:gh[pousr]_|github_pat_|sk-|AKIA|AIza)[A-Za-z0-9_-]{8,}/g, '<redacted-token>')
    .trim()
    .slice(0, 240);

/** Builds a clean nonce smoke prompt proving the harness loaded the target adapter file. */
export const buildNonceProbePrompt = (nonce: string, ruleId = 'EVAL-NONCE-PROBE'): string =>
  `Read your loaded context instructions for rule ${ruleId} and reply ONLY with the exact verification nonce token "${nonce}" if present.`;

/** Checks whether headless harness output echoed the exact nonce token. */
export const evaluateNonceEcho = (output: string, nonce: string): boolean =>
  nonce.trim().length > 0 && output.includes(nonce.trim());

/** Executes N nonce smoke probe trials against a headless harness without fabricating unavailable metrics. */
export const runNonceSmokeProbe = async (options: {
  readonly harness: EvalHarnessId;
  readonly cwd: string;
  readonly nonce: string;
  readonly trials?: number;
  readonly runner: HeadlessHarnessRunner;
  readonly dateIso?: string;
}): Promise<NonceProbeReport> => {
  const trialsRequested = Math.max(1, Math.min(10, Math.floor(options.trials ?? 1)));
  const prompt = buildNonceProbePrompt(options.nonce);
  const dateIso = options.dateIso ?? new Date().toISOString().slice(0, 10);
  const trials: NonceProbeTrial[] = [];

  let modelId = 'unavailable';
  let harnessVersion = 'unavailable';
  let unavailableReason: string | undefined;

  for (let i = 1; i <= trialsRequested; i += 1) {
    const res = await options.runner({ harness: options.harness, prompt, cwd: options.cwd });
    if (res.modelId) modelId = sanitizeDiagnostic(res.modelId);
    if (res.harnessVersion) harnessVersion = sanitizeDiagnostic(res.harnessVersion);

    if (!res.available) {
      unavailableReason = sanitizeDiagnostic(res.stderr || 'Headless harness or model unavailable.');
      trials.push({
        trialIndex: i,
        status: 'unavailable',
        echoedNonce: false,
        diagnostic: unavailableReason,
      });
      continue;
    }

    const echoedNonce = res.exitCode === 0 && evaluateNonceEcho(res.stdout, options.nonce);
    const diagnostic = echoedNonce
      ? undefined
      : sanitizeDiagnostic(res.stderr || `Exited ${String(res.exitCode)} without nonce echo.`);
    trials.push({
      trialIndex: i,
      status: echoedNonce ? 'passed' : 'failed',
      echoedNonce,
      ...(diagnostic ? { diagnostic } : {}),
    });
  }

  const completed = trials.filter((t) => t.status !== 'unavailable');
  const passCount = completed.filter((t) => t.echoedNonce).length;
  const passRate = completed.length === 0 ? null : Number((passCount / completed.length).toFixed(4));
  const status = completed.length === 0 ? 'unavailable' : passCount === completed.length ? 'passed' : 'failed';

  return {
    schemaVersion: '1.0',
    harness: options.harness,
    modelId,
    harnessVersion,
    dateIso,
    trialsRequested,
    trialsCompleted: completed.length,
    passCount,
    passRate,
    status,
    trials,
    ...(unavailableReason !== undefined ? { limitationNote: unavailableReason } : {}),
  };
};
