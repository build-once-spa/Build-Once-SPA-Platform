import { CLI_USAGE_TEXT, createSuccessfulResponse } from '../constants/responses.ts';
import type { CliResponseEnvelope } from '../types/dependencies.ts';

export const helpController = async (): Promise<CliResponseEnvelope<string>> => {
  return {
    ...createSuccessfulResponse('CLI usage displayed', CLI_USAGE_TEXT, 200),
    rawText: CLI_USAGE_TEXT,
  };
};
