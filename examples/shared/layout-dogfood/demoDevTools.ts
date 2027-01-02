import {
  SHELL_LAYOUT_MODE_OPTIONS, SbcDevToolsOverlay, SbcLayoutInspector,
  bindContainerDisplayMatrix, type ContainerDisplayMatrixController, type DisplayLayoutMode,
} from '@openwebclient/ui-chrome';
import { SbcNotificationCenter, type NotificationItem } from '@openwebclient/ui-kit';
import { THEME_CATALOG, getActiveTheme } from '@openwebclient/ui-tokens/theme';
import {
  DEFAULT_DEMO_THEME_PRESET_ID,
  applyDemoThemePreset,
  resolveInitialDemoThemePresetId,
} from '../theme/demoThemePresets.ts';

/** Options configuring the shared `@openwebclient/ui-chrome` DevTools & Layout Inspector dock across platform demos. */
export interface DemoDevToolsDockOptions {
  readonly appLabel: string;
  readonly route?: string;
  readonly onThemeChange?: (presetId: string) => void;
}

const VALID_MODES = new Set([
  'mobile-compact',
  'mobile-landscape',
  'tablet-split',
  'desktop-standard',
  'desktop-wide',
  'tv-compact',
  'tv-10ft',
]);
const isMode = (raw: unknown): raw is DisplayLayoutMode => typeof raw === 'string' && VALID_MODES.has(raw);
const readDetail = <T>(ev: Event, key: string): T | undefined =>
  ev instanceof CustomEvent && typeof ev.detail === 'object' && ev.detail !== null ? Reflect.get(ev.detail, key) : undefined;

/** Registers `<sbc-layout-inspector>`, `<sbc-devtools-overlay>`, and `<sbc-notification-center>` once. */
export const ensureDemoDevToolsElements = (): void => {
  if (typeof customElements === 'undefined') return;
  const defs: ReadonlyArray<readonly [string, CustomElementConstructor]> = [
    ['sbc-layout-inspector', SbcLayoutInspector],
    ['sbc-devtools-overlay', SbcDevToolsOverlay],
    ['sbc-notification-center', SbcNotificationCenter],
  ];
  for (const [tag, ctor] of defs) { if (!customElements.get(tag)) customElements.define(tag, ctor); }
};

/** Renders the progressive-disclosure `<sbc-layout-inspector>`, `<sbc-devtools-overlay>`, and `<sbc-notification-center>` dock. */
export const renderDemoDevToolsDock = (): string => `
  <sbc-notification-center id="demo-notifs"></sbc-notification-center>
  <div class="demo-devtools-dock">
    <sbc-layout-inspector id="demo-layout-inspector" hide-trigger></sbc-layout-inspector>
    <sbc-devtools-overlay id="demo-devtools" compact hide-trigger></sbc-devtools-overlay>
  </div>`;

/** Binds `<sbc-layout-inspector>`, `<sbc-devtools-overlay>` (12 WCAG AA themes), `Shift+D`, and toast notifications. */
export const bindDemoDevToolsDock = (root: HTMLElement, opts: DemoDevToolsDockOptions): (() => void) => {
  ensureDemoDevToolsElements();
  const inspectorEl = root.querySelector<SbcLayoutInspector>('#demo-layout-inspector');
  const devToolsEl = root.querySelector<SbcDevToolsOverlay>('#demo-devtools');
  const notifsEl = root.querySelector<SbcNotificationCenter>('#demo-notifs');
  const targetEl = root.querySelector<HTMLElement>('main') ?? root;

  const matrix: ContainerDisplayMatrixController = bindContainerDisplayMatrix(targetEl, { targetId: 'desktop-web', clientClass: 'browser' });
  inspectorEl?.attachController?.(matrix, targetEl);

  let toastSeq = 0;
  let toasts: NotificationItem[] = [];
  const pushToast = (message: string): void => {
    if (!notifsEl) return;
    toastSeq += 1;
    toasts = [...toasts.slice(-3), { id: `demo-toast-${toastSeq}`, message }];
    notifsEl.notifications = toasts;
  };

  const syncDevTools = (): void => {
    if (!devToolsEl) return;
    const layout = matrix.getLayout();
    const themeId = getActiveTheme().id ?? DEFAULT_DEMO_THEME_PRESET_ID;

    devToolsEl.snapshot = {
      targetId: 'desktop-web', themeId, themeOptions: THEME_CATALOG.map(({ id, label }) => ({ id, label })),
      capabilitySummary: `${opts.appLabel} · 12 WCAG AA Themes`, route: opts.route ?? '/',
      flags: { 'displayMatrix.strictBinding': layout.strictBinding },
      layoutControl: {
        activeMode: layout.mode, navChrome: layout.navChrome, strictBinding: layout.strictBinding,
        isOverridden: layout.isOverridden, overrideMode: layout.strictBinding ? 'auto' : layout.mode,
        scale01: layout.scale01, containerWidth: layout.containerWidth, containerHeight: layout.containerHeight,
        modeOptions: SHELL_LAYOUT_MODE_OPTIONS,
      },
      qos: { theme: themeId, strictBinding: layout.strictBinding },
    };
  };

  void applyDemoThemePreset(resolveInitialDemoThemePresetId(), false).then(syncDevTools);

  const onThemeChange = (ev: Event): void => {
    const themeId = readDetail<string>(ev, 'themeId');
    if (!themeId) return;
    void applyDemoThemePreset(themeId, true).then((preset) => {
      syncDevTools();
      pushToast(`Theme: ${preset.label ?? themeId}`);
      opts.onThemeChange?.(themeId);
    });
  };

  const onLayoutStrict = (ev: Event): void => {
    const enabled = readDetail<boolean>(ev, 'strictBinding');
    if (typeof enabled === 'boolean') {
      matrix.setStrictBinding(enabled);
      syncDevTools();
    }
  };

  const onLayoutMode = (ev: Event): void => {
    const mode = readDetail<unknown>(ev, 'mode');
    if (mode === 'auto') matrix.setStrictBinding(true);
    else if (isMode(mode)) matrix.setOverrideMode(mode);
    syncDevTools();
  };

  const onLayoutScale = (ev: Event): void => {
    const scale01 = readDetail<number>(ev, 'scale01');
    if (typeof scale01 === 'number') {
      matrix.setOverrideScale(scale01);
      syncDevTools();
    }
  };

  const onKeyDown = (ev: KeyboardEvent): void => {
    const tag = ev.target instanceof Element ? ev.target.tagName : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
    if (ev.shiftKey && (ev.key === 'D' || ev.key === 'd') && inspectorEl) {
      ev.preventDefault();
      if (devToolsEl?.open) devToolsEl.open = false;
      inspectorEl.open = !inspectorEl.open;
    } else if (ev.key === 'Escape') {
      if (inspectorEl?.open) inspectorEl.open = false;
      if (devToolsEl?.open) devToolsEl.open = false;
    }
  };

  const evs: ReadonlyArray<readonly [string, EventListener]> = [
    ['sbc-devtools-theme-change', onThemeChange], ['sbc-devtools-layout-strict', onLayoutStrict],
    ['sbc-devtools-layout-mode', onLayoutMode], ['sbc-devtools-layout-scale', onLayoutScale],
  ];
  for (const [n, fn] of evs) root.addEventListener(n, fn);
  if (typeof window !== 'undefined') window.addEventListener('keydown', onKeyDown);
  syncDevTools();

  return () => {
    matrix.disconnect();
    for (const [n, fn] of evs) root.removeEventListener(n, fn);
    if (typeof window !== 'undefined') window.removeEventListener('keydown', onKeyDown);
  };
};
