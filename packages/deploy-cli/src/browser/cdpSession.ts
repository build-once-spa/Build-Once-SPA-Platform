import {
  extractConsoleErrorText,
  extractExceptionMessage,
  extractFailedResponse,
  isConsoleErrorParams,
  parseCdpMessage,
} from './cdpMessageParser.ts';

/** Minimal Chrome DevTools Protocol client surface for headless browser smoke probes. */
export interface CdpSession {
  send: (
    method: string,
    params?: Record<string, unknown>,
  ) => Promise<Record<string, unknown>>;
  waitForLoad: (timeoutMs: number) => Promise<void>;
  consoleErrors: string[];
  pageErrors: string[];
  failedResponses: Array<{ url: string; status: number }>;
  close: () => void;
}

const connectWebSocket = (wsUrl: string, timeoutMs: number): Promise<WebSocket> => {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    const timer = setTimeout(
      () => reject(new Error('CDP WebSocket connect timeout')),
      timeoutMs,
    );

    ws.addEventListener('open', () => {
      clearTimeout(timer);
      resolve(ws);
    });
    ws.addEventListener('error', (ev) => {
      clearTimeout(timer);
      reject(new Error(`CDP WebSocket error: ${String(ev)}`));
    });
  });
};

export const createCdpSession = async (
  wsUrl: string,
  timeoutMs: number,
): Promise<CdpSession> => {
  const ws = await connectWebSocket(wsUrl, timeoutMs);
  const pending = new Map<
    number,
    { resolve: (val: Record<string, unknown>) => void; reject: (err: Error) => void }
  >();
  let nextId = 1;

  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const failedResponses: Array<{ url: string; status: number }> = [];
  let loadResolve: (() => void) | undefined;
  const loadPromise = new Promise<void>((resolve) => {
    loadResolve = resolve;
  });

  ws.addEventListener('message', (event) => {
    const msg = parseCdpMessage(String(event.data));
    if (!msg) return;

    if (msg.id !== undefined) {
      const waiter = pending.get(msg.id);
      if (!waiter) return;
      pending.delete(msg.id);
      if (msg.errorMessage !== undefined) waiter.reject(new Error(msg.errorMessage));
      else waiter.resolve(msg.result ?? {});
      return;
    }

    if (msg.method === 'Page.loadEventFired') {
      loadResolve?.();
    } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params && isConsoleErrorParams(msg.params)) {
      consoleErrors.push(extractConsoleErrorText(msg.params));
    } else if (msg.method === 'Runtime.exceptionThrown' && msg.params) {
      pageErrors.push(extractExceptionMessage(msg.params));
    } else if (msg.method === 'Network.responseReceived' && msg.params) {
      const failed = extractFailedResponse(msg.params);
      if (failed) failedResponses.push(failed);
    }
  });

  const send = (method: string, params: Record<string, unknown> = {}) =>
    new Promise<Record<string, unknown>>((resolve, reject) => {
      const id = nextId++;
      const timer = setTimeout(() => {
        pending.delete(id);
        reject(new Error(`CDP timeout waiting for ${method}`));
      }, timeoutMs);

      pending.set(id, {
        resolve: (val) => {
          clearTimeout(timer);
          resolve(val);
        },
        reject: (err) => {
          clearTimeout(timer);
          reject(err);
        },
      });
      ws.send(JSON.stringify({ id, method, params }));
    });

  const waitForLoad = async (waitMs: number): Promise<void> => {
    let loadTimer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        loadPromise,
        new Promise<void>((_, reject) => {
          loadTimer = setTimeout(
            () => reject(new Error(`Navigation timeout after ${waitMs}ms`)),
            waitMs,
          );
        }),
      ]);
    } finally {
      if (loadTimer) clearTimeout(loadTimer);
    }
  };

  return {
    send,
    waitForLoad,
    consoleErrors,
    pageErrors,
    failedResponses,
    close: () => ws.close(),
  };
};
