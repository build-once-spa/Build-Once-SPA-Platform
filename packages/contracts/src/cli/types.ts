import type { CLI_OUTPUT_FORMAT, CLI_RESPONSE_TYPE, STDIO_MODE } from './enums.ts';

/** Canonical CLI response envelope status type. */
export type CliResponseType = (typeof CLI_RESPONSE_TYPE)[keyof typeof CLI_RESPONSE_TYPE];

/** Canonical CLI output format discriminant. */
export type CliOutputFormat = (typeof CLI_OUTPUT_FORMAT)[keyof typeof CLI_OUTPUT_FORMAT];

/** Canonical child-process stdio mode discriminant. */
export type StdioMode = (typeof STDIO_MODE)[keyof typeof STDIO_MODE];

/** Structured JSON body serialized by a CLI response envelope. */
export interface CliResponseBody<T = unknown> {
  code: number;
  type: string;
  message: string;
  cause?: string;
  data?: T;
}

/** Uniform HTTP-style CLI execution result separating exit status, raw output, and structured payload. */
export interface CliResponseEnvelope<T = unknown> {
  statusCode: number;
  ok: boolean;
  exitCode?: number;
  rawText?: string;
  body: CliResponseBody<T>;
}
