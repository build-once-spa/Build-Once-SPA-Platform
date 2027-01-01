import { CANARY_CHANNEL } from './canaryEnums.ts';

export const VIEWER_REQUEST_POLICIES_TEMPLATE = `
function checkPreviewAccess(event, request, uri) {
  if (!PREVIEW_ACCESS.enabled) return null;

  const viewerIp = event.viewer && event.viewer.ip ? event.viewer.ip : '';
  if (
    PREVIEW_ACCESS.allowedIps.length > 0 &&
    PREVIEW_ACCESS.allowedIps.indexOf(viewerIp) !== -1
  ) {
    return null;
  }

  const headerToken = getHeaderValue(request.headers, PREVIEW_ACCESS.headerName);
  if (
    headerToken &&
    PREVIEW_ACCESS.allowedTokens.indexOf(headerToken) !== -1
  ) {
    return null;
  }

  const cookieToken = getCookieValue(request.cookies, PREVIEW_ACCESS.cookieName);
  if (
    cookieToken &&
    PREVIEW_ACCESS.allowedTokens.indexOf(cookieToken) !== -1
  ) {
    return null;
  }

  const queryToken = getQueryValue(
    request.querystring,
    PREVIEW_ACCESS.queryParamName
  );
  if (
    queryToken &&
    PREVIEW_ACCESS.allowedTokens.indexOf(queryToken) !== -1
  ) {
    const cleanQs = buildQueryString(
      request.querystring,
      PREVIEW_ACCESS.queryParamName
    );
    const segments = uri.split('/').filter(Boolean);
    const redirectUri =
      segments.length === 2 ? '/' + segments[0] + '/' + segments[1] + '/' : uri;
    const cookies = {};
    cookies[PREVIEW_ACCESS.cookieName] = {
      value: queryToken,
      attributes: 'HttpOnly; Secure; SameSite=Lax; Path=/' + PREVIEW_ACCESS.previewPrefix + '; Max-Age=43200'
    };
    return {
      statusCode: 302,
      statusDescription: 'Found',
      headers: {
        location: { value: redirectUri + cleanQs },
        'cache-control': { value: 'no-store' },
        'x-robots-tag': { value: 'noindex, nofollow' }
      },
      cookies: cookies
    };
  }

  return {
    statusCode: 403,
    statusDescription: 'Forbidden',
    headers: {
      'content-type': { value: 'text/plain; charset=utf-8' },
      'cache-control': { value: 'no-store' },
      'x-robots-tag': { value: 'noindex, nofollow' }
    },
    body: 'Preview access requires an authorized token or allowlisted IP.'
  };
}

function shouldRouteToCanary(event, request) {
  if (!CANARY_CONFIG.enabled) return false;

  const queryOverride = getQueryValue(
    request.querystring,
    CANARY_CONFIG.queryParamName
  ).toLowerCase();
  if (queryOverride === '${CANARY_CHANNEL.CANARY}') return true;
  if (queryOverride === '${CANARY_CHANNEL.STABLE}') return false;

  const cookieChannel = getCookieValue(
    request.cookies,
    CANARY_CONFIG.cookieName
  ).toLowerCase();
  if (cookieChannel === '${CANARY_CHANNEL.CANARY}') return true;
  if (cookieChannel === '${CANARY_CHANNEL.STABLE}') return false;

  if (CANARY_CONFIG.rolloutPercentage <= 0) return false;
  if (CANARY_CONFIG.rolloutPercentage >= 100) return true;

  const seed =
    (event.viewer && event.viewer.ip) ||
    getHeaderValue(request.headers, 'user-agent') ||
    'default';
  return fnv1aBucket(seed) < CANARY_CONFIG.rolloutPercentage;
}
`.trim();
