import { dispatchAgenticCli } from './router.ts';
import type { AgenticCliResponse } from './types.ts';

/** Executes `build-once-agentic`, prints output to stdout/stderr, and sets `process.exitCode`. */
export const runAgenticCli = async (argv: readonly string[], cwd = process.cwd()): Promise<AgenticCliResponse> => {
  const response = await dispatchAgenticCli(argv, { cwd });

  if (typeof response.rawText === 'string') {
    console.log(response.rawText);
  } else if (response.ok && response.body.data !== undefined) {
    console.log(JSON.stringify(response.body.data, null, 2));
  } else if (!response.ok) {
    if (response.body.data !== undefined) {
      console.log(JSON.stringify(response.body.data, null, 2));
    } else {
      const causeSuffix = response.body.cause ? ` (cause: ${response.body.cause})` : '';
      console.error(`${response.body.message}${causeSuffix}`);
    }
  }

  if (typeof response.exitCode === 'number') {
    process.exitCode = response.exitCode;
  } else if (!response.ok) {
    process.exitCode = 1;
  }

  return response;
};
