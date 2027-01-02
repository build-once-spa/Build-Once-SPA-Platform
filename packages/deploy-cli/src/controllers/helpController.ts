import { HTTP_STATUS } from '@build-once-spa/contracts/http';
import { CLI_USAGE_TEXT, createSuccessfulResponse } from '../constants/responses.ts';
import type { CliResponseEnvelope } from '../types/dependencies.ts';

export const helpController = async (): Promise<CliResponseEnvelope<string>> => {
  return {
    ...createSuccessfulResponse('CLI usage displayed', CLI_USAGE_TEXT, HTTP_STATUS.OK),
    rawText: CLI_USAGE_TEXT,
  };
};
