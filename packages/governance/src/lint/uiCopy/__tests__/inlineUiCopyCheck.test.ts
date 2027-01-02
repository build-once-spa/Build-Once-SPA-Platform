import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import ts from 'typescript';
import { classifyAstViolation } from '#rfc/rfcRuleMatcher.ts';
import { checkInlineUiCopy } from '../inlineUiCopyCheck.ts';
import { runRfcLint } from '../../rfcLint.ts';

const tempDirs: string[] = [];
const makeTempRoot = (): string => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ui-copy-lint-'));
  tempDirs.push(dir);
  return dir;
};

const writeFile = (root: string, rel: string, content: string): void => {
  const full = path.join(root, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, 'utf8');
};

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('checkInlineUiCopy (no-inline-ui-copy)', () => {
  it('flags un-interpolated human copy in HTML templates, JSX, and nav/route/tab objects', async () => {
    const root = makeTempRoot();
    writeFile(root, 'packages/ui-chrome/src/Header.ts', [
      'export const render = () => html`',
      '  <button aria-label="Close dialog">Save changes</button>',
      '  <a href="/home">Go Home</a>',
      '  <h1>Welcome back</h1>',
      '  <input placeholder="Search movies" title="Filter list" />',
      '`;',
    ].join('\n'));
    writeFile(root, 'src/routes/nav.ts', [
      'export const navItems = [{ path: "/settings", label: "Account Settings", title: "Manage profile" }];',
    ].join('\n'));
    writeFile(root, 'src/components/Action.tsx', [
      'export const Action = () => <button aria-label="Submit form">Submit</button>;',
    ].join('\n'));

    const warnRes = checkInlineUiCopy(ts, root, { mode: 'warn', allowedFiles: [] });
    assert.equal(warnRes.violations.length, 0);
    assert.ok(warnRes.warnings.length >= 9);
    assert.ok(warnRes.warnings.every((w) => classifyAstViolation(w) === 'no-inline-ui-copy'));

    const errRes = checkInlineUiCopy(ts, root, { mode: 'error', allowedFiles: [] });
    assert.equal(errRes.warnings.length, 0);
    assert.equal(errRes.violations.length, warnRes.warnings.length);

    const rfcRes = await runRfcLint({
      rootDir: root,
      inlineUiCopy: { mode: 'error', allowedFiles: [] },
      skipWaivers: true,
    });
    assert.equal(rfcRes.ok, false);
    assert.ok(rfcRes.violations.some((v) => v.includes('[no-inline-ui-copy]')));
  });

  it('skips interpolated templates, CSS blocks, technical attributes, URLs, icons, and exempt files', () => {
    const root = makeTempRoot();
    writeFile(root, 'packages/ui-chrome/src/Safe.ts', [
      'const styles = css`<style>button { title: "ignored"; }</style>`;',
      'export const render = (labels: Record<string, string>) => html`',
      '  <style>.btn { content: "ignored"; }</style>',
      '  <div class="btn-primary" id="main-shell" data-testid="hero-card" role="region" slot="header">',
      '    <button type="submit" aria-label="${labels.close}" title="mdi:home">${labels.save}</button>',
      '    <a href="https://example.com/docs" aria-label="chevron-right">/api/v1</a>',
      '    <input placeholder="navHome" title="https://example.com" />',
      '  </div>',
      '`;',
    ].join('\n'));
    writeFile(root, 'packages/ui-chrome/src/headerLabels.ts', 'export const HEADER_LABELS = { title: "Welcome" };\n');
    writeFile(root, 'packages/ui-chrome/src/headerCopy.ts', 'export const HEADER_COPY = { cta: "Get started" };\n');
    writeFile(root, 'packages/ui-chrome/src/__tests__/Header.test.ts', 'export const t = html`<button>Test</button>`;\n');
    writeFile(root, 'packages/core/src/nonUi.ts', 'export const r = `<button>Ignored outside UI</button>`;\n');

    const res = checkInlineUiCopy(ts, root, { mode: 'error', allowedFiles: [] });
    assert.deepEqual(res.violations, []);
    assert.equal(res.filesChecked, 1);

    const offRes = checkInlineUiCopy(ts, root, { mode: 'off', allowedFiles: [] });
    assert.equal(offRes.filesChecked, 0);
  });
});
