import type http from 'node:http';
import vm from 'node:vm';

import {
  createViewerRequestFunctionCode,
  type ViewerRequestFunctionOptions,
} from '@build-once-spa/cdk-spa-preview';
import type { CfValueEntry } from './httpParsers.ts';

/** Rewritten request or short-circuit HTTP response returned by the simulated CloudFront Function. */
export interface EdgeResult {
  statusCode?: number;
  uri?: string;
  body?: string;
  headers?: Record<string, { value: string }>;
  cookies?: Record<string, { value: string; attributes?: string }>;
}

/** CloudFront Functions v2.0 `viewer-request` event payload constructed from an incoming HTTP request. */
export interface EdgeEvent {
  viewer: { ip: string };
  request: {
    method: string;
    uri: string;
    querystring: Record<string, CfValueEntry>;
    headers: Record<string, CfValueEntry>;
    cookies: Record<string, CfValueEntry>;
  };
}

/** Edge simulator configuration pairing CloudFront router options with local artifact directories. */
export interface LocalEdgeServerOptions extends ViewerRequestFunctionOptions {
  stableRoot?: string;
  previewRoot?: string;
  canaryRoot?: string;
}

export const compileEdgeHandler = (
  options: ViewerRequestFunctionOptions,
): (ev: EdgeEvent) => EdgeResult => {
  const source = createViewerRequestFunctionCode(options);
  const context: { __handler?: (ev: EdgeEvent) => EdgeResult } = {};
  vm.createContext(context);
  vm.runInContext(`${source}\nthis.__handler = handler;`, context);
  if (typeof context.__handler !== 'function') {
    throw new Error('Failed to compile CloudFront viewer-request handler.');
  }
  return context.__handler;
};

export const sendEdgeResponse = (res: http.ServerResponse, result: EdgeResult): void => {
  const headers: Record<string, string | string[]> = {};
  if (result.headers) {
    for (const [k, v] of Object.entries(result.headers)) {
      headers[k] = v.value;
    }
  }

  if (result.cookies) {
    const setCookies = Object.entries(result.cookies).map(
      ([name, c]) => `${name}=${c.value}${c.attributes ? `; ${c.attributes}` : ''}`,
    );
    if (setCookies.length > 0) headers['set-cookie'] = setCookies;
  }

  res.writeHead(result.statusCode ?? 200, headers);
  res.end(result.body ?? '');
};
