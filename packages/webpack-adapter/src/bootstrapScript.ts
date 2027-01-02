import {
  DEFAULT_META_TAG_NAME,
  DEFAULT_MOUNT_PATTERNS,
  PACKAGED_APP_PROTOCOLS,
  normalizeBasePath,
} from '@build-once-spa/runtime-base-path';
import type { BasePathPattern } from '@build-once-spa/runtime-base-path';

import type { BuildOnceSpaWebpackPluginOptions } from './types.ts';

/** Default runtime global function name exposed for Webpack asset resolution. */
export const DEFAULT_WEBPACK_RESOLVER_GLOBAL = '__BUILD_ONCE_RESOLVE_ASSET__';

/** Validates that a configured global identifier is a safe JavaScript identifier. */
export const assertSafeWebpackIdentifier = (name: string): string => {
  if (!/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(name)) {
    throw new Error(
      `Invalid resolverGlobalName "${name}": must be a valid JavaScript identifier.`,
    );
  }
  return name;
};

const serializeMountPatterns = (patterns: readonly BasePathPattern[]): string => {
  const entries = patterns.map((pattern) => {
    if (typeof pattern === 'string') {
      return JSON.stringify({ kind: 'prefix', value: normalizeBasePath(pattern) });
    }
    return JSON.stringify({
      kind: 'regex',
      source: pattern.source,
      flags: pattern.flags.replace(/g/g, ''),
    });
  });
  return `[${entries.join(',')}]`;
};

/**
 * Generates an ES5/ES2017-compatible synchronous `<head>` bootstrap script
 * that sets `window.__BUILD_ONCE_BASE_PATH__`, `window.__webpack_public_path__`,
 * `window[resolverGlobalName]`, and `<base href>` before Webpack chunks run.
 */
export const createWebpackRuntimeBootstrapScript = (
  options: BuildOnceSpaWebpackPluginOptions = {},
): string => {
  const resolverName = assertSafeWebpackIdentifier(
    options.resolverGlobalName ?? DEFAULT_WEBPACK_RESOLVER_GLOBAL,
  );
  const mountPatternsJson = serializeMountPatterns(
    options.mountPatterns ?? DEFAULT_MOUNT_PATTERNS,
  );
  const defaultBasePath = normalizeBasePath(options.defaultBasePath ?? '/');
  const metaTagName = options.metaTagName ?? DEFAULT_META_TAG_NAME;
  const injectBaseTag = options.injectBaseTag !== false;
  const packagedProtocols = options.packagedProtocols ?? PACKAGED_APP_PROTOCOLS;

  return `(function(){
  var g = typeof window !== 'undefined' ? window : (typeof self !== 'undefined' ? self : {});
  var loc = g.location || {};
  var doc = g.document;
  var packaged = ${JSON.stringify(packagedProtocols)};
  var proto = typeof loc.protocol === 'string' ? loc.protocol.toLowerCase() : '';
  var isPackaged = packaged.indexOf(proto) !== -1;

  function norm(raw) {
    if (!raw || typeof raw !== 'string') return '/';
    var t = raw.trim();
    if (!t || t === '/' || t.indexOf('//') === 0 || /^[a-zA-Z][a-zA-Z\\d+.-]*:/.test(t)) return '/';
    var q = t.search(/[?#]/);
    if (q !== -1) t = t.slice(0, q);
    if (t.charAt(0) !== '/') t = '/' + t;
    var parts = t.split('/');
    var out = [];
    for (var i = 0; i < parts.length; i++) {
      var seg = parts[i];
      if (!seg || seg === '.') continue;
      if (seg === '..') { out.pop(); continue; }
      out.push(seg);
    }
    return out.length ? '/' + out.join('/') : '/';
  }

  function cleanFile(f) {
    var s = String(f || '').trim();
    if (/^(?:[a-zA-Z][a-zA-Z\\d+.-]*:|\\/\\/|data:|blob:|mailto:|tel:)/.test(s)) return null;
    return s.replace(/^\\.\\//, '').replace(/^\\/+/, '');
  }

  var base = ${JSON.stringify(defaultBasePath)};
  if (isPackaged) {
    base = '/';
  } else if (typeof g.__BUILD_ONCE_BASE_PATH__ === 'string' && g.__BUILD_ONCE_BASE_PATH__.trim()) {
    base = norm(g.__BUILD_ONCE_BASE_PATH__);
  } else {
    var metaVal = '';
    if (doc && typeof doc.querySelector === 'function') {
      var meta = doc.querySelector('meta[name="' + ${JSON.stringify(metaTagName)} + '"]');
      if (meta && typeof meta.getAttribute === 'function') metaVal = meta.getAttribute('content') || '';
    }
    if (metaVal && metaVal.trim()) {
      base = norm(metaVal);
    } else {
      var pathname = typeof loc.pathname === 'string' ? loc.pathname : '/';
      var pats = ${mountPatternsJson};
      for (var i = 0; i < pats.length; i++) {
        var p = pats[i];
        if (p.kind === 'prefix') {
          if (p.value === '/' || pathname === p.value || pathname.indexOf(p.value + '/') === 0) {
            base = p.value;
            break;
          }
        } else {
          var m = pathname.match(new RegExp(p.source, p.flags));
          if (m && m[0]) { base = norm(m[0]); break; }
        }
      }
    }
  }

  var prefix = isPackaged ? './' : (base === '/' ? '/' : base + '/');
  g.__BUILD_ONCE_BASE_PATH__ = base;
  g.__webpack_public_path__ = prefix;
  g[${JSON.stringify(resolverName)}] = function(file) {
    var cleaned = cleanFile(file);
    if (cleaned === null) return String(file || '');
    return prefix + cleaned;
  };

  if (${JSON.stringify(injectBaseTag)} && !isPackaged && doc && doc.head && typeof doc.createElement === 'function') {
    var existing = typeof doc.querySelector === 'function' ? doc.querySelector('base') : null;
    if (existing && typeof existing.setAttribute === 'function') {
      existing.setAttribute('href', prefix);
    } else if (typeof doc.head.insertBefore === 'function') {
      var el = doc.createElement('base');
      if (typeof el.setAttribute === 'function') el.setAttribute('href', prefix);
      doc.head.insertBefore(el, doc.head.firstChild || null);
    }
  }
})();`;
};
