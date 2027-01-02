import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  DISPLAY_LAYOUT_MATRIX,
  DISPLAY_SCALE_MAX_WIDTH,
  DISPLAY_SCALE_MIN_WIDTH,
  bindContainerDisplayMatrix,
  containerWidthToScale,
  parseLayoutQueryParams,
  resolveDisplayLayout,
  scaleToContainerWidth,
  type DisplayDeviceContext,
  type DisplayLayoutMode,
  type DisplayMatrixResizeEntryLike,
  type DisplayMatrixTargetElement,
} from '@build-once-spa/example-shared';

const DESKTOP: DisplayDeviceContext = { clientClass: 'desktop', inputMode: 'pointer' };
const TV: DisplayDeviceContext = { clientClass: 'tv', inputMode: 'dpad' };
const CONSOLE: DisplayDeviceContext = { clientClass: 'console', inputMode: 'dpad' };
const MOBILE_TOUCH: DisplayDeviceContext = { clientClass: 'mobile', inputMode: 'touch' };

function createFakeElement(initialWidth: number, initialHeight: number) {
  const attrs = new Map<string, string>();
  const styles = new Map<string, string>();
  let width = initialWidth;
  let height = initialHeight;

  const el: DisplayMatrixTargetElement = {
    get clientWidth() {
      return width;
    },
    get clientHeight() {
      return height;
    },
    getBoundingClientRect: () => ({ width, height }),
    setAttribute: (k: string, v: string) => {
      attrs.set(k, v);
    },
    style: {
      setProperty: (k: string, v: string | null) => {
        styles.set(k, v ?? '');
      },
    },
  };

  return {
    el,
    attrs,
    styles,
    setSize: (nextWidth: number, nextHeight: number) => {
      width = nextWidth;
      height = nextHeight;
    },
  };
}

describe('Deterministic Container-Aware Display Matrix (DeviceContext x ContainerDimensions)', () => {
  it('should resolve all 6 deterministic DisplayLayoutMode entries and apply height-aware compact hero clamp', () => {
    const tv10ft = resolveDisplayLayout(TV, { width: 1280, height: 720 });
    assert.equal(tv10ft.mode, 'tv-10ft');
    assert.equal(tv10ft.navChrome, 'collapsed-rail');
    assert.equal(tv10ft.gridColumns, 4);
    assert.equal(tv10ft.minHitTargetPx, 48);
    assert.equal(tv10ft.heroDensity, 'standard');
    assert.equal(tv10ft.strictBinding, true);
    assert.equal(tv10ft.isOverridden, false);

    const tvCompact = resolveDisplayLayout(CONSOLE, { width: 1024, height: 720 });
    assert.equal(tvCompact.mode, 'tv-compact');
    assert.equal(tvCompact.gridColumns, 3);
    assert.equal(tvCompact.minHitTargetPx, 48);

    const mobile = resolveDisplayLayout(DESKTOP, { width: 390, height: 844 });
    assert.equal(mobile.mode, 'mobile-compact');
    assert.equal(mobile.navChrome, 'bottom-bar');
    assert.equal(mobile.gridColumns, 1);
    assert.equal(mobile.density, 'compact');

    const tablet = resolveDisplayLayout(MOBILE_TOUCH, { width: 768, height: 1024 });
    assert.equal(tablet.mode, 'tablet-split');
    assert.equal(tablet.navChrome, 'top-bar-drawer');
    assert.equal(tablet.gridColumns, 2);

    const standard = resolveDisplayLayout(DESKTOP, { width: 1280, height: 720 });
    assert.equal(standard.mode, 'desktop-standard');
    assert.equal(standard.navChrome, 'top-bar');
    assert.equal(standard.gridColumns, 3);

    const wide = resolveDisplayLayout(DESKTOP, { width: 1600, height: 900 });
    assert.equal(wide.mode, 'desktop-wide');
    assert.equal(wide.gridColumns, 4);
    assert.equal(wide.density, 'spacious');

    const shortViewport = resolveDisplayLayout(DESKTOP, { width: 1280, height: 480 });
    assert.equal(shortViewport.mode, 'desktop-standard');
    assert.equal(shortViewport.heroDensity, 'compact');

    assert.equal(Object.keys(DISPLAY_LAYOUT_MATRIX).length, 6);
  });

  it('should enforce strictBinding feature flag lock and deterministic override precedence (API > Scale > Query > Auto)', () => {
    const locked = resolveDisplayLayout(DESKTOP, { width: 1280, height: 800 }, { overrideMode: 'mobile-compact' });
    assert.equal(locked.strictBinding, true);
    assert.equal(locked.mode, 'desktop-standard');
    assert.equal(locked.isOverridden, false);
    assert.equal(locked.overrideSource, 'none');

    const shorthandApi = resolveDisplayLayout(DESKTOP, { width: 1280, height: 800 }, 'mobile-compact');
    assert.equal(shorthandApi.strictBinding, false);
    assert.equal(shorthandApi.mode, 'mobile-compact');
    assert.equal(shorthandApi.isOverridden, true);
    assert.equal(shorthandApi.overrideSource, 'api');

    const apiBeatsAll = resolveDisplayLayout(DESKTOP, { width: 1280, height: 800 }, {
      strictBinding: false,
      overrideMode: 'tablet-split',
      overrideScale: 0.05,
      querySearch: '?layout=desktop-wide',
    });
    assert.equal(apiBeatsAll.mode, 'tablet-split');
    assert.equal(apiBeatsAll.overrideSource, 'api');

    const scaleBeatsQuery = resolveDisplayLayout(DESKTOP, { width: 1280, height: 800 }, {
      strictBinding: false,
      overrideScale: 0.05,
      querySearch: '?layout=desktop-wide',
    });
    assert.equal(scaleBeatsQuery.mode, 'mobile-compact');
    assert.equal(scaleBeatsQuery.overrideSource, 'scale');

    const queryUnlocks = resolveDisplayLayout(DESKTOP, { width: 1280, height: 800 }, {
      querySearch: '?layout=mobile-compact',
    });
    assert.equal(queryUnlocks.strictBinding, false);
    assert.equal(queryUnlocks.mode, 'mobile-compact');
    assert.equal(queryUnlocks.isOverridden, true);
    assert.equal(queryUnlocks.overrideSource, 'query');

    const queryAutoSnapsBack = resolveDisplayLayout(DESKTOP, { width: 1280, height: 800 }, {
      querySearch: '?layout=auto',
    });
    assert.equal(queryAutoSnapsBack.strictBinding, true);
    assert.equal(queryAutoSnapsBack.mode, 'desktop-standard');
    assert.equal(queryAutoSnapsBack.isOverridden, false);
    assert.equal(queryAutoSnapsBack.overrideSource, 'none');

    const queryStrictFalse = resolveDisplayLayout(DESKTOP, { width: 1280, height: 800 }, {
      querySearch: '?strictLayout=false',
      overrideMode: 'tablet-split',
    });
    assert.equal(queryStrictFalse.strictBinding, false);
    assert.equal(queryStrictFalse.mode, 'tablet-split');
    assert.equal(queryStrictFalse.overrideSource, 'api');

    const parsed = parseLayoutQueryParams('?layout=tv-10ft&layoutScale=0.5&strictLayout=false');
    assert.equal(parsed.mode, 'tv-10ft');
    assert.equal(parsed.scale01, 0.5);
    assert.equal(parsed.strictFlag, false);
  });

  it('should map continuous 0 -> 1 dogfooding scale across 320px..1920px cleanly and traverse all responsive modes', () => {
    assert.equal(scaleToContainerWidth(0), DISPLAY_SCALE_MIN_WIDTH);
    assert.equal(scaleToContainerWidth(1), DISPLAY_SCALE_MAX_WIDTH);
    assert.equal(scaleToContainerWidth(-0.5), DISPLAY_SCALE_MIN_WIDTH);
    assert.equal(scaleToContainerWidth(2.5), DISPLAY_SCALE_MAX_WIDTH);
    assert.equal(scaleToContainerWidth(Number.NaN), DISPLAY_SCALE_MIN_WIDTH);
    assert.equal(containerWidthToScale(320), 0);
    assert.equal(containerWidthToScale(1920), 1);

    const samples: Array<{ scale: number; expectedMode: DisplayLayoutMode }> = [
      { scale: 0, expectedMode: 'mobile-compact' },
      { scale: 0.15, expectedMode: 'mobile-compact' },
      { scale: 0.25, expectedMode: 'tablet-split' },
      { scale: 0.5, expectedMode: 'desktop-standard' },
      { scale: 0.75, expectedMode: 'desktop-wide' },
      { scale: 1, expectedMode: 'desktop-wide' },
    ];

    for (const s of samples) {
      const viaApi = resolveDisplayLayout(DESKTOP, { width: 1280, height: 800 }, {
        strictBinding: false,
        overrideScale: s.scale,
      });
      assert.equal(viaApi.mode, s.expectedMode, `scale=${s.scale} must resolve ${s.expectedMode}`);
      assert.equal(viaApi.overrideSource, 'scale');
      assert.equal(viaApi.effectiveWidthPx, scaleToContainerWidth(s.scale));

      const viaQuery = resolveDisplayLayout(DESKTOP, { width: 1280, height: 800 }, {
        querySearch: `?layoutScale=${s.scale}`,
      });
      assert.equal(viaQuery.mode, s.expectedMode, `?layoutScale=${s.scale} must resolve ${s.expectedMode}`);
      assert.equal(viaQuery.strictBinding, false);
    }
  });

  it('should stamp live container attributes, toggle strictBinding flag, and snap back to ResizeObserver tracking', () => {
    const fake = createFakeElement(1280, 720);
    const holder: { cb: ((entries: ReadonlyArray<DisplayMatrixResizeEntryLike>) => void) | null } = {
      cb: null,
    };
    let disconnected = false;

    const ctrl = bindContainerDisplayMatrix(fake.el, DESKTOP, {
      createObserver: (cb) => {
        holder.cb = cb;
        return {
          observe: () => { },
          disconnect: () => {
            disconnected = true;
          },
        };
      },
    });
    assert.equal(fake.attrs.get('data-layout-mode'), 'desktop-standard');
    assert.equal(fake.attrs.get('data-layout-strict'), 'true');
    assert.equal(fake.attrs.get('data-layout-override'), 'false');
    assert.equal(fake.styles.get('--layout-grid-cols'), '3');

    fake.setSize(390, 844);
    holder.cb?.([{ contentRect: { width: 390, height: 844 } }]);
    assert.equal(fake.attrs.get('data-layout-mode'), 'mobile-compact');
    assert.equal(fake.styles.get('--layout-grid-cols'), '1');

    fake.setSize(1280, 720);
    holder.cb?.([{ contentRect: { width: 1280, height: 720 } }]);
    assert.equal(fake.attrs.get('data-layout-mode'), 'desktop-standard');

    ctrl.setOverrideMode('mobile-compact');
    assert.equal(fake.attrs.get('data-layout-mode'), 'desktop-standard');
    assert.equal(fake.attrs.get('data-layout-strict'), 'true');
    assert.equal(fake.attrs.get('data-layout-override'), 'false');

    ctrl.setStrictBinding(false);
    assert.equal(fake.attrs.get('data-layout-mode'), 'mobile-compact');
    assert.equal(fake.attrs.get('data-layout-strict'), 'false');
    assert.equal(fake.attrs.get('data-layout-override'), 'true');

    ctrl.setOverrideMode(null);
    ctrl.setOverrideScale(0.25);
    assert.equal(fake.attrs.get('data-layout-mode'), 'tablet-split');
    assert.equal(fake.attrs.get('data-layout-scale'), '0.250');

    ctrl.setStrictBinding(true);
    assert.equal(fake.attrs.get('data-layout-mode'), 'desktop-standard');
    assert.equal(fake.attrs.get('data-layout-strict'), 'true');
    assert.equal(fake.attrs.get('data-layout-override'), 'false');

    ctrl.setStrictBinding(false);
    ctrl.setDeviceContext(TV);
    ctrl.setSimulatedViewport({ width: 1920, height: 1080 });
    assert.equal(fake.attrs.get('data-layout-mode'), 'tv-10ft');
    assert.equal(fake.attrs.get('data-layout-override'), 'true');
    assert.equal(ctrl.getDeviceContext().clientClass, 'tv');

    ctrl.setStrictBinding(true);
    assert.equal(fake.attrs.get('data-layout-mode'), 'desktop-standard');
    assert.equal(ctrl.getDeviceContext().clientClass, 'desktop');

    ctrl.disconnect();
    assert.equal(disconnected, true);
  });
});
