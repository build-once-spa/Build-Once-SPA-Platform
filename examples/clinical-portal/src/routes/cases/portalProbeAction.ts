import {
  createActionRunState,
  formatActionStamp,
  runActionWithFeedback,
  type ActionButtonLike,
  type ActionFocusTarget,
  type ActionRunResult,
  type ActionRunStamp,
  type ActionUiState,
} from '#shared';
import type { LiveNetworkProof } from '#portal/shared/api/liveNetworkProof';

/** Minimal DOM root used by the live probe feedback controller. */
export interface ProbeRootLike {
  querySelector(selector: string): ActionButtonLike | null;
}

/** Injectable options for the clinical live fetch()/SHA-256 probe controller. */
export interface PortalProbeControllerOptions {
  readonly rootEl: ProbeRootLike;
  readonly runProbe: () => Promise<LiveNetworkProof>;
  readonly onProof?: (proof: LiveNetworkProof) => void;
  readonly scheduleAfterPaint?: (task: () => void) => void;
  readonly now?: () => number;
  readonly clock?: () => Date;
}

/** Controller exposing probe refresh, settled stamp, and status snapshot for re-renders. */
export interface PortalProbeController {
  readonly runState: ReturnType<typeof createActionRunState>;
  refresh(focusTarget?: ActionFocusTarget): Promise<ActionRunResult<LiveNetworkProof>>;
  getStatus(): { readonly text: string; readonly state: ActionUiState };
}

const PROBE_IDLE_LABEL = 'Re-Run Live fetch() + SHA-256 Check';
const PROBE_BUSY_LABEL = 'Probing live fetch() + SHA-256…';
const PROBE_BUSY_STATUS = 'Probing live fetch() and computing SHA-256…';

const setText = (rootEl: ProbeRootLike, selector: string, value: string): void => {
  const el = rootEl.querySelector(selector);
  if (el) el.textContent = value;
};

const applyProbeCard = (rootEl: ProbeRootLike, proof: LiveNetworkProof): void => {
  setText(rootEl, '#probe-broken-status', `fetch("${proof.brokenUrl}") → ${proof.brokenHttpStatus}`);
  const liveLine = `fetch(resolvedBundle) → ${proof.liveHttpStatus} · ${(proof.liveBytes / 1024).toFixed(1)} KB · SHA-256: ${proof.liveSha256}`;
  setText(rootEl, '#probe-live-status', liveLine);
};

/** Creates the shared busy/settled controller for `#btn-run-probe` and mount-switch refreshes. */
export const createPortalProbeController = (params: PortalProbeControllerOptions): PortalProbeController => {
  const runState = createActionRunState();
  let stamp: ActionRunStamp | null = null;

  const refresh = async (focusTarget?: ActionFocusTarget): Promise<ActionRunResult<LiveNetworkProof>> => {
    const runOptions = {
      state: runState,
      buttons: [
        {
          button: () => params.rootEl.querySelector('#btn-run-probe'),
          idleLabel: PROBE_IDLE_LABEL,
          busyLabel: PROBE_BUSY_LABEL,
        },
      ],
      status: () => params.rootEl.querySelector('#probe-status'),
      busyStatusText: PROBE_BUSY_STATUS,
      run: params.runProbe,
      onSuccess: (proof: LiveNetworkProof, settled: ActionRunStamp) => {
        stamp = settled;
        params.onProof?.(proof);
        applyProbeCard(params.rootEl, proof);
      },
      onError: (error: unknown, failed: ActionRunStamp) => {
        stamp = failed;
        const detail = failed.detail ?? (error instanceof Error ? error.message : String(error));
        setText(params.rootEl, '#probe-live-status', `fetch(resolvedBundle) → probe failed: ${detail}`);
      },
      ...(focusTarget === undefined ? {} : { focusTarget }),
      ...(params.scheduleAfterPaint ? { scheduleAfterPaint: params.scheduleAfterPaint } : {}),
      ...(params.now ? { now: params.now } : {}),
      ...(params.clock ? { clock: params.clock } : {}),
    };

    return runActionWithFeedback<LiveNetworkProof>(runOptions);
  };

  return {
    runState,
    refresh,
    getStatus: () => {
      if (!stamp) return { text: 'Ready', state: 'idle' };
      return { text: formatActionStamp(stamp), state: stamp.ok ? 'settled' : 'error' };
    },
  };
};
