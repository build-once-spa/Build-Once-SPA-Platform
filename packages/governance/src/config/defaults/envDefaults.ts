/** Reads an environment variable from the Node process environment at the composition root. */
export const readGovernanceEnv = (key: string): string | undefined => {
  return process.env[key];
};

/** Builds a clean child-worker environment without nested `NODE_TEST_CONTEXT`. */
export const buildWorkerEnv = (overrides: Readonly<Record<string, string>>): NodeJS.ProcessEnv => {
  const { NODE_TEST_CONTEXT: _ignoredTestContext, ...baseEnv } = process.env;
  return { ...baseEnv, ...overrides };
};
