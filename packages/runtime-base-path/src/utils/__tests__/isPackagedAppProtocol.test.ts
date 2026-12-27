import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isPackagedAppProtocol, isPackagedAppRuntime } from '../isPackagedAppProtocol.ts';

describe('runtime-base-path isPackagedAppProtocol', () => {
  it('detects packaged Smart TV protocols case-insensitively and ignores http/https/empty', () => {
    assert.equal(isPackagedAppProtocol('FILE:'), true);
    assert.equal(isPackagedAppProtocol(' app: '), true);
    assert.equal(isPackagedAppProtocol('widget:'), true);
    assert.equal(isPackagedAppProtocol('https:'), false);
    assert.equal(isPackagedAppProtocol(null), false);
  });

  it('checks explicit protocol before runtime global location protocol', () => {
    assert.equal(isPackagedAppRuntime({ protocol: 'file:' }), true);
    assert.equal(isPackagedAppRuntime({ runtimeGlobal: { location: { protocol: 'app:' } } }), true);
    assert.equal(isPackagedAppRuntime({ runtimeGlobal: { location: { protocol: 'https:' } } }), false);
  });
});
