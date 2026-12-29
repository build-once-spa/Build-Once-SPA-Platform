/** Parsed JSON-RPC / event message from Chrome DevTools Protocol WebSocket. */
export interface ParsedCdpMessage {
  readonly id?: number;
  readonly method?: string;
  readonly params?: object;
  readonly result?: Record<string, unknown>;
  readonly errorMessage?: string;
}

const getProp = (obj: object, key: string): unknown => {
  const hit = Object.entries(obj).find(([k]) => k === key);
  return hit ? hit[1] : undefined;
};

const toUnknownRecord = (value: unknown): Record<string, unknown> | undefined => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return undefined;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value)) out[k] = v;
  return out;
};

export const extractConsoleErrorText = (params: object): string => {
  const rawArgs = getProp(params, 'args');
  const args = Array.isArray(rawArgs) ? rawArgs : [];

  const text = args
    .map((arg) => {
      if (typeof arg !== 'object' || arg === null) return '';
      const val = getProp(arg, 'value');
      if (val !== undefined) return String(val);
      const desc = getProp(arg, 'description');
      return typeof desc === 'string' ? desc : '';
    })
    .filter(Boolean)
    .join(' ');

  return text || 'console.error';
};

export const extractExceptionMessage = (params: object): string => {
  const details = getProp(params, 'exceptionDetails');
  if (typeof details !== 'object' || details === null) return 'Uncaught exception';
  const exc = getProp(details, 'exception');
  if (typeof exc === 'object' && exc !== null) {
    const desc = getProp(exc, 'description');
    if (typeof desc === 'string' && desc.length > 0) return desc;
  }
  const text = getProp(details, 'text');
  return typeof text === 'string' && text.length > 0 ? text : 'Uncaught exception';
};

export const extractFailedResponse = (params: object): { url: string; status: number } | null => {
  const response = getProp(params, 'response');
  if (typeof response !== 'object' || response === null) return null;
  const status = getProp(response, 'status');
  if (typeof status !== 'number' || status < 400) return null;
  const url = getProp(response, 'url');
  return { url: typeof url === 'string' ? url : '', status };
};

export const parseCdpMessage = (rawData: string): ParsedCdpMessage | null => {
  const parsed: unknown = JSON.parse(rawData);
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return null;

  const id = getProp(parsed, 'id');
  const method = getProp(parsed, 'method');
  const params = getProp(parsed, 'params');
  const result = toUnknownRecord(getProp(parsed, 'result'));
  const error = getProp(parsed, 'error');
  const errorMsg =
    typeof error === 'object' && error !== null ? getProp(error, 'message') : undefined;

  return {
    ...(typeof id === 'number' ? { id } : {}),
    ...(typeof method === 'string' ? { method } : {}),
    ...(typeof params === 'object' && params !== null ? { params } : {}),
    ...(result !== undefined ? { result } : {}),
    ...(typeof errorMsg === 'string' ? { errorMessage: errorMsg } : {}),
  };
};

export const isConsoleErrorParams = (params: object): boolean => {
  return getProp(params, 'type') === 'error';
};
