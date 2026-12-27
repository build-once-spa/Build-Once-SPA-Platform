/** Reads an environment variable from the Node process environment at the composition root. */
export function readGovernanceEnv(key: string): string | undefined {
  return process.env[key];
}
