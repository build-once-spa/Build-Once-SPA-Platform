import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { LogFields, LoggerLike, LogLevel } from '../index.ts';

describe('@build-once-spa/contracts/logging', () => {
  it('supports LoggerLike and optional child logger scoping', () => {
    const records: Array<{ level: LogLevel; message: string; fields?: LogFields }> = [];
    const makeLogger = (base: LogFields = {}): LoggerLike => ({
      debug: (message, fields) => records.push({
        level: 'debug',
        message,
        fields: { ...base, ...fields },
      }),
      info: (message, fields) => records.push({
        level: 'info',
        message,
        fields: { ...base, ...fields },
      }),
      warn: (message, fields) => records.push({
        level: 'warn',
        message,
        fields: { ...base, ...fields },
      }),
      error: (message, fields) => records.push({
        level: 'error',
        message,
        fields: { ...base, ...fields },
      }),
      child: (bindings) => makeLogger({ ...base, ...bindings }),
    });

    const child = makeLogger({ service: 'contracts' }).child?.({ requestId: 'r-1' });
    child?.info('initialized', { ok: true });
    assert.equal(records.length, 1);
    assert.equal(records[0]?.fields?.['service'], 'contracts');
    assert.equal(records[0]?.fields?.['requestId'], 'r-1');
  });
});
