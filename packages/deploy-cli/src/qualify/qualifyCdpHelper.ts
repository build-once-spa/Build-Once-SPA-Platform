import fsp from 'node:fs/promises';
import type { BoxContainmentProbeInput, BoxRect } from '../browser/boxContainmentProbe.ts';
import { createCdpSession, type CdpSession } from '../browser/cdpSession.ts';
import { findSystemChromeExecutable } from '../browser/chromeCdpRunner.ts';
import { launchChromeCdp } from '../browser/chromeStartup.ts';
import type { HydrationStabilityProbeInput } from '../browser/hydrationStabilityProbe.ts';
import { DEPLOY_ARTIFACT_PATHS } from '../providers/constants.ts';
import type { QualifyReport, QualifyStateKind } from './types.ts';
import type { UxFloorDomSnapshot } from './uxFloorProbe.ts';

const prop = (obj: unknown, key: string): unknown =>
  typeof obj === 'object' && obj !== null ? Object.entries(obj).find(([k]) => k === key)?.[1] : undefined;
const num = (v: unknown, fallback = 0): number => (typeof v === 'number' && Number.isFinite(v) ? v : fallback);
const str = (v: unknown, fallback = ''): string => (typeof v === 'string' ? v : fallback);
const bool = (v: unknown, fallback = false): boolean => (typeof v === 'boolean' ? v : fallback);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const strArr = (v: unknown): string[] => arr(v).filter((x): x is string => typeof x === 'string');

const parseRect = (v: unknown): BoxRect => ({
  left: num(prop(v, 'left')), top: num(prop(v, 'top')), right: num(prop(v, 'right')),
  bottom: num(prop(v, 'bottom')), width: num(prop(v, 'width')), height: num(prop(v, 'height')),
});

const parseBoxProbeInput = (raw: unknown): BoxContainmentProbeInput => {
  const vp = prop(raw, 'viewport');
  return {
    viewport: {
      width: num(prop(vp, 'width')),
      height: num(prop(vp, 'height')),
      documentScrollWidth: num(prop(vp, 'documentScrollWidth')),
    },
    elements: arr(prop(raw, 'elements')).map((el) => {
      const container = prop(el, 'containerRect');
      return {
        selector: str(prop(el, 'selector')), tagName: str(prop(el, 'tagName')), rect: parseRect(prop(el, 'rect')),
        ...(container ? { containerRect: parseRect(container) } : {}), scrollWidth: num(prop(el, 'scrollWidth')), clientWidth: num(prop(el, 'clientWidth')),
      };
    }),
  };
};

const parseHydrationProbeInput = (raw: unknown): HydrationStabilityProbeInput => ({
  cls: num(prop(raw, 'cls')),
  footerTopSamples: arr(prop(raw, 'footerTopSamples')).filter((n): n is number => typeof n === 'number'),
  overlays: arr(prop(raw, 'overlays')).map((o) => ({
    selector: str(prop(o, 'selector')), visible: bool(prop(o, 'visible')), hasContent: bool(prop(o, 'hasContent')),
    width: num(prop(o, 'width')), height: num(prop(o, 'height')),
  })),
});

const STATE_KINDS: readonly QualifyStateKind[] = ['ideal', 'loading', 'empty', 'overflow', 'error'];

const parseUxFloorSnapshot = (raw: unknown): UxFloorDomSnapshot => ({
  hasMainLandmark: bool(prop(raw, 'hasMainLandmark')), hasSkipLink: bool(prop(raw, 'hasSkipLink')),
  hasActiveNavOrLiveRegion: bool(prop(raw, 'hasActiveNavOrLiveRegion')), unlabeledSelectors: strArr(prop(raw, 'unlabeledSelectors')),
  focusTrapSelectors: strArr(prop(raw, 'focusTrapSelectors')),
  undersizedTargets: arr(prop(raw, 'undersizedTargets')).map((t) => ({
    selector: str(prop(t, 'selector')),
    width: num(prop(t, 'width')),
    height: num(prop(t, 'height')),
  })),
  bodyFontPx: num(prop(raw, 'bodyFontPx')),
  proseOutOfBounds: arr(prop(raw, 'proseOutOfBounds')).map((p) => ({ selector: str(prop(p, 'selector')), approxCh: num(prop(p, 'approxCh')) })),
  horizontalOverflowPx: num(prop(raw, 'horizontalOverflowPx')),
  missingStates: strArr(prop(raw, 'missingStates')).filter((s): s is QualifyStateKind => STATE_KINDS.some((k) => k === s)),
});

/** Validates raw CDP probe payloads into typed containment, hydration, and UX floor inputs. */
export const parseQualifySnapshots = (raw: {
  readonly box: unknown; readonly hydration: unknown; readonly ux: unknown;
}): {
  readonly box: BoxContainmentProbeInput;
  readonly hydration: HydrationStabilityProbeInput;
  readonly ux: UxFloorDomSnapshot;
} => ({
  box: parseBoxProbeInput(raw.box),
  hydration: parseHydrationProbeInput(raw.hydration),
  ux: parseUxFloorSnapshot(raw.ux),
});

/** Evaluates a JS expression in the active CDP session and returns its JSON value. */
export const evalCdpJson = async (session: CdpSession, expression: string, awaitPromise = false): Promise<unknown> => {
  const res = await session.send('Runtime.evaluate', {
    expression,
    returnByValue: true,
    awaitPromise,
  });
  return prop(res['result'], 'value');
};

/** Verifies `/version.json` SHA against `expectedSha` on the target origin. */
export const checkQualifyVersionSha = async (baseUrl: string, expectedSha: string): Promise<QualifyReport['shaCheck']> => {
  const manifestUrl = new URL(DEPLOY_ARTIFACT_PATHS.VERSION_JSON, baseUrl).toString();
  try {
    const res = await fetch(manifestUrl);
    if (!res.ok) return {
      ok: false,
      expected: expectedSha,
      detail: `HTTP ${res.status} fetching ${manifestUrl}`,
    };

    const actual = prop(await res.json(), 'sha');
    const actualStr = typeof actual === 'string' ? actual : undefined;
    const ok = actualStr === expectedSha;
    return {
      ok,
      expected: expectedSha,
      ...(actualStr ? { actual: actualStr } : {}),
      detail: ok ? `Manifest SHA matches ${expectedSha}` : `Expected SHA ${expectedSha}, got ${actualStr ?? 'missing'}`,
    };
  } catch (err) {
    return {
      ok: false,
      expected: expectedSha,
      detail: err instanceof Error ? err.message : String(err),
    };
  }
};

/** Launches headless Chrome and attaches a CDP session to the first page target. */
export const openQualifyCdpSession = async (timeoutMs: number): Promise<{ session: CdpSession; cleanup: () => Promise<void> }> => {
  const chromeBin = findSystemChromeExecutable();
  if (!chromeBin) throw new Error('Headless Chrome/Chromium executable not found for qualify crawl.');

  const { proc, devToolsBase, userDataDir } = await launchChromeCdp(chromeBin, Math.max(timeoutMs, 30_000));
  const targetsRaw: unknown = await (await fetch(`${devToolsBase}/json/list`)).json();
  const pageWsUrl = arr(targetsRaw).map((t) => (prop(t, 'type') === 'page' ? prop(t, 'webSocketDebuggerUrl') : undefined)).find((u) => typeof u === 'string');

  if (typeof pageWsUrl !== 'string') {
    proc.kill('SIGKILL');
    await fsp.rm(userDataDir, { recursive: true, force: true }).catch(() => undefined);
    throw new Error('Headless Chrome did not expose a debuggable page target.');
  }

  const session = await createCdpSession(pageWsUrl, timeoutMs);
  return {
    session, cleanup: async () => {
      session.close();
      proc.kill('SIGKILL');
      await fsp.rm(userDataDir, { recursive: true, force: true }).catch(() => undefined);
    }
  };
};
