/** Canonical frozen fallback defaults for agentic telemetry, metadata, and CLI options. */
export const AGENTIC_DEFAULTS = Object.freeze({
  unknownValue: 'unknown',
} as const);

/** Default gitignored repository-relative path for the append-only JSONL session telemetry ledger. */
export const DEFAULT_TELEMETRY_LEDGER_REL_PATH = '.ai/telemetry/sessions.jsonl';

/** Returns the runtime process environment map from the agentic composition root. */
export const resolveAgenticProcessEnv = (): NodeJS.ProcessEnv => {
  return process.env;
};

/** Evaluates whether `AGENTIC_KILL_SWITCH` is enabled in the supplied environment map. */
export const isAgenticKillSwitchEnvEnabled = (
  env: Readonly<Record<string, string | undefined>> = resolveAgenticProcessEnv(),
): boolean => {
  return env['AGENTIC_KILL_SWITCH'] === '1';
};
