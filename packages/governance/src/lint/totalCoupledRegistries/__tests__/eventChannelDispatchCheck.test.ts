import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { EVENT_BUS_METHOD, isEventBusMethod } from '@build-once-spa/contracts/events';
import { checkClosedWorldDispatch } from '../closedWorldDispatchCheck.ts';
import { checkEventChannelDispatch } from '../eventChannelDispatchCheck.ts';

const scan = (code: string, relPath = 'src/player/playbackEngine.ts'): string[] => {
  const sf = ts.createSourceFile(relPath, code, ts.ScriptTarget.Latest, true);
  return checkEventChannelDispatch(ts, sf, relPath);
};

describe('checkEventChannelDispatch', () => {
  it('flags raw colon-delimited domain:event literals in .emit(), .on(), .once(), and .off()', () => {
    const code = `
      export function wire(bus: {
        emit: (ch: string, p?: unknown) => void;
        on: (ch: string, fn: () => void) => void;
        once: (ch: string, fn: () => void) => void;
        off: (ch: string, fn: () => void) => void;
      }) {
        const handler = () => {};
        bus.emit('player:audio-change', { track: 1 });
        bus.on('player:subtitle-change', handler);
        bus.once(\`auth:token-expired\`, handler);
        bus.off('player:audio-change', handler);
      }
    `;
    const violations = scan(code);
    assert.equal(violations.length, 4);
    assert.ok(violations.every((v) => v.includes('[RFC-001-TOTAL-COUPLED-REGISTRIES]')));
    assert.ok(violations[0]?.includes('.emit()') && violations[0]?.includes('player:audio-change'));
    assert.ok(violations[1]?.includes('.on()') && violations[1]?.includes('player:subtitle-change'));
    assert.ok(violations[2]?.includes('.once()') && violations[2]?.includes('auth:token-expired'));
    assert.ok(violations[3]?.includes('.off()') && violations[3]?.includes('player:audio-change'));
  });

  it('flags repeated helper calls with >= 3 distinct domain:event literals in one non-test file', () => {
    const code = `
      declare function sync(channel: string, value?: unknown): void;
      export function bindEngine() {
        sync('player:audio-change', 1);
        sync('player:subtitle-change', 2);
        sync('player:track-change', 3);
      }
    `;
    const sf = ts.createSourceFile('src/engine.ts', code, ts.ScriptTarget.Latest, true);
    const violations = checkClosedWorldDispatch(ts, sf, 'src/engine.ts');
    assert.equal(violations.length, 3);
    assert.ok(violations.every((v) => v.includes('[RFC-001-TOTAL-COUPLED-REGISTRIES]') && v.includes('3 distinct channels')));
  });

  it('allows URLs, CSS pseudo-classes, clock times, <3 helper calls, constants, and test files', () => {
    const safeCode = `
      declare function fetchUrl(url: string): void;
      declare function query(sel: string): void;
      declare function formatTime(t: string): void;
      declare function sync(ch: string): void;
      export const EVENTS = { AUDIO: 'player:audio-change' } as const;
      export function run(bus: { emit: (ch: string) => void; on: (ch: string, fn: () => void) => void }) {
        fetchUrl('https://example.com/api');
        query(':hover');
        formatTime('12:00');
        bus.emit(EVENTS.AUDIO);
        bus.on(EVENTS.AUDIO, () => {});
        sync('player:audio-change');
        sync('player:play');
        sync('player:audio-change');
      }
    `;
    assert.deepEqual(scan(safeCode, 'src/ui/controls.ts'), []);

    const testFileCode = `
      export const run = (bus: { emit: (ch: string) => void }) => bus.emit('player:audio-change');
    `;
    assert.deepEqual(scan(testFileCode, 'src/__tests__/playback.test.ts'), []);
    assert.deepEqual(scan(testFileCode, 'src/playback.spec.ts'), []);
  });

  it('reuses closed-world EventBus method constants from contracts and validates isEventBusMethod()', () => {
    assert.equal(Object.isFrozen(EVENT_BUS_METHOD), true);
    assert.equal(Object.keys(EVENT_BUS_METHOD).length, 4);
    assert.equal(isEventBusMethod('emit'), true);
    assert.equal(isEventBusMethod('on'), true);
    assert.equal(isEventBusMethod('once'), true);
    assert.equal(isEventBusMethod('off'), true);
    assert.equal(isEventBusMethod('dispatch'), false);
    assert.equal(isEventBusMethod(null), false);
    assert.equal(isEventBusMethod(42), false);
  });
});
