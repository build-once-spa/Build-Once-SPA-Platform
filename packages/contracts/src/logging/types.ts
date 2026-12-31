import type { LOG_LEVEL } from './enums.ts';

/** Standard structured log severity levels. */
export type LogLevel = (typeof LOG_LEVEL)[keyof typeof LOG_LEVEL];

/** Read-only structured context fields attached to log records. */
export type LogFields = Readonly<Record<string, unknown>>;

/** Framework-agnostic structural logger contract with optional child scoping. */
export interface LoggerLike {
  debug(message: string, fields?: LogFields): void;
  info(message: string, fields?: LogFields): void;
  warn(message: string, fields?: LogFields): void;
  error(message: string, fields?: LogFields): void;
  child?(bindings: LogFields): LoggerLike;
}
