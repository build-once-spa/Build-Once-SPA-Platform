import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  VITE_BUILT_URL_TYPE,
  VITE_HOST_TYPE,
  isViteBuiltUrlType,
  isViteHostType,
} from '../viteHostEnums.ts';

describe('vite-adapter viteHostEnums', () => {
  it('validates Vite host and built-url types with frozen enums', () => {
    assert.equal(Object.isFrozen(VITE_HOST_TYPE), true);
    assert.equal(Object.isFrozen(VITE_BUILT_URL_TYPE), true);
    assert.equal(isViteHostType('js'), true);
    assert.equal(isViteHostType('css'), true);
    assert.equal(isViteHostType('html'), true);
    assert.equal(isViteHostType('wasm'), false);
    assert.equal(isViteHostType(42), false);
    assert.equal(isViteBuiltUrlType('public'), true);
    assert.equal(isViteBuiltUrlType('asset'), true);
    assert.equal(isViteBuiltUrlType('inline'), false);
  });
});
