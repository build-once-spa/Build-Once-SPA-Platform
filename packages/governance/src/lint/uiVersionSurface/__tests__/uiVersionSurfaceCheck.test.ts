import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  UI_VERSION_SURFACE_STATUS,
  checkUiVersionSurface,
  isUiVersionSurfaceStatus,
} from '../uiVersionSurfaceCheck.ts';
import {
  UI_VERSION_SURFACE_MARKER,
  UI_VERSION_SURFACE_MODE,
  isUiVersionSurfaceMarker,
  isUiVersionSurfaceMode,
} from '../enums.ts';

describe('lint/uiVersionSurface/uiVersionSurfaceCheck', () => {
  it('validates closed-world enum guards', () => {
    assert.equal(isUiVersionSurfaceMode('error'), true);
    assert.equal(isUiVersionSurfaceMode('invalid'), false);
    assert.equal(isUiVersionSurfaceMarker(UI_VERSION_SURFACE_MARKER.SBC_APP_VERSION), true);
    assert.equal(isUiVersionSurfaceMarker('nope'), false);
    assert.equal(isUiVersionSurfaceStatus(UI_VERSION_SURFACE_STATUS.PASSED), true);
    assert.equal(isUiVersionSurfaceStatus('nope'), false);
  });

  it('skips repos that do not reference version.json', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ui-ver-skip-'));
    try {
      fs.mkdirSync(path.join(tmp, 'src'), { recursive: true });
      fs.writeFileSync(path.join(tmp, 'src/main.ts'), 'export const boot = () => 1;\n');
      const res = checkUiVersionSurface(tmp);
      assert.equal(res.ok, true);
      assert.equal(res.status, UI_VERSION_SURFACE_STATUS.SKIPPED);
      assert.equal(res.referencesVersionJson, false);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('fails when version.json is referenced without a user-visible version surface', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ui-ver-fail-'));
    try {
      fs.mkdirSync(path.join(tmp, 'src'), { recursive: true });
      fs.writeFileSync(path.join(tmp, 'src/main.ts'), 'fetch("/version.json");\n');
      const res = checkUiVersionSurface(tmp);
      assert.equal(res.ok, false);
      assert.equal(res.status, UI_VERSION_SURFACE_STATUS.MISSING_SURFACE);
      assert.equal(res.violations.length, 1);

      const warnRes = checkUiVersionSurface(tmp, { mode: UI_VERSION_SURFACE_MODE.WARN });
      assert.equal(warnRes.ok, true);
      assert.equal(warnRes.warnings.length, 1);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it('passes when sbc-app-version, data-build-version, or fetchVersionManifest is mounted', () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ui-ver-pass-'));
    try {
      fs.mkdirSync(path.join(tmp, 'apps/web'), { recursive: true });
      fs.writeFileSync(path.join(tmp, 'package.json'), '{"scripts":{"stamp":"echo version.json"}}');
      fs.writeFileSync(path.join(tmp, 'apps/web/footer.ts'), 'export const el = "<sbc-app-version></sbc-app-version>";\n');
      const res = checkUiVersionSurface(tmp);
      assert.equal(res.ok, true);
      assert.equal(res.status, UI_VERSION_SURFACE_STATUS.PASSED);
      assert.deepEqual(res.matchedMarkers, [UI_VERSION_SURFACE_MARKER.SBC_APP_VERSION]);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
