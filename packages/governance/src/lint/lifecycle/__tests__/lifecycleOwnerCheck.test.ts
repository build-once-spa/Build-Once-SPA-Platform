import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import ts from 'typescript';
import { checkSingleLifecycleOwner } from '../lifecycleOwnerCheck.ts';

const runCheck = (code: string, isTest = false): string[] => {
  const sf = ts.createSourceFile('src/boot.ts', code, ts.ScriptTarget.Latest, true);
  return checkSingleLifecycleOwner(ts, sf, 'src/boot.ts', isTest);
};

describe('checkSingleLifecycleOwner (RFC-001-SINGLE-LIFECYCLE-OWNER)', () => {
  it('flags self-referential initializer TDZ closures', () => {
    const code = [
      'const pipeline = createSpaBootPipeline({',
      '  start: () => {',
      '    pipeline.dispose();',
      '  },',
      '});',
      'const selfRef = new Manager({ onClose: () => selfRef.stop() });',
      'const direct = { a: direct };',
    ].join('\n');

    const hits = runCheck(code);
    assert.ok(hits.some((h) => h.includes('self-referential initializer for "pipeline"')));
    assert.ok(hits.some((h) => h.includes('self-referential initializer for "selfRef"')));
    assert.ok(hits.some((h) => h.includes('self-referential initializer for "direct"')));
    assert.ok(hits.every((h) => h.includes('RFC-001-SINGLE-LIFECYCLE-OWNER')));
  });

  it('flags duplicate pagehide -> dispose() and inverted dispose() inside boot pipeline phases', () => {
    const code = [
      'const boot = createSpaBootPipeline({',
      '  mount: () => {',
      "    window.addEventListener('pagehide', () => other.dispose());",
      '  },',
      '  start: () => {',
      '    disposePipeline();',
      '  },',
      '});',
    ].join('\n');

    const hits = runCheck(code);
    assert.ok(hits.some((h) => h.includes('duplicate pagehide listener inside boot pipeline "mount" phase')));
    assert.ok(hits.some((h) => h.includes('inverted/premature disposePipeline() inside boot pipeline "start" phase')));
  });

  it('flags duplicate pagehide -> dispose() registrations in the same module', () => {
    const code = [
      "window.addEventListener('pagehide', () => a.dispose());",
      "window.addEventListener('pagehide', () => b.dispose());",
    ].join('\n');

    const hits = runCheck(code);
    assert.equal(hits.length, 1);
    assert.ok(hits[0]?.includes('duplicate pagehide -> dispose() registration'));
  });

  it('allows recursive arrow functions, shadowed parameters, property names, and clean boot pipelines', () => {
    const clean = [
      'const visit = (n: number): number => (n <= 0 ? 0 : visit(n - 1));',
      'const cfg = makeConfig({ cfg: 42, run: (cfg: string) => cfg.trim() });',
      'const pipeline = createSpaBootPipeline({',
      '  env: () => ({ ok: true }),',
      '  services: ({ onDispose }) => { onDispose(() => service.dispose()); },',
      '  dispose: async () => { await cleanup(); },',
      '});',
      'export { visit, cfg, pipeline };',
    ].join('\n');

    assert.deepEqual(runCheck(clean), []);
    assert.deepEqual(runCheck('const x = fn(() => x);', true), []);
  });
});
