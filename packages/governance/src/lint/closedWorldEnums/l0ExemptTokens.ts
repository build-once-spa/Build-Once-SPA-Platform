/** Standard DOM, HTML, CSS, ARIA, HTTP, and JS/JSON tokens exempted from L0 literal-lifting checks. */
export const EXEMPT_STANDARD_TOKENS: ReadonlySet<string> = new Set(Object.freeze([
  // HTML elements
  'div', 'span', 'p', 'a', 'ul', 'ol', 'li', 'button', 'input', 'select', 'option', 'textarea',
  'form', 'label', 'img', 'svg', 'path', 'canvas', 'video', 'audio', 'source', 'track',
  'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'section', 'header', 'footer', 'main',
  'nav', 'aside', 'article', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'pre', 'code', 'strong',
  'em', 'br', 'hr', 'iframe', 'dialog', 'slot', 'template', 'style', 'script', 'link', 'meta',
  'head', 'body', 'html', 'details', 'summary', 'figure', 'figcaption',
  // DOM events
  'click', 'dblclick', 'change', 'input', 'submit', 'reset', 'focus', 'blur', 'keydown',
  'keyup', 'keypress', 'mousedown', 'mouseup', 'mousemove', 'mouseenter', 'mouseleave',
  'mouseover', 'mouseout', 'pointerdown', 'pointerup', 'pointermove', 'touchstart', 'touchend',
  'touchmove', 'scroll', 'resize', 'load', 'unload', 'error', 'abort', 'play', 'pause', 'ended',
  'timeupdate', 'volumechange', 'seeking', 'seeked', 'waiting', 'canplay', 'loadedmetadata',
  'loadeddata', 'message', 'open', 'close', 'storage', 'popstate', 'hashchange',
  'visibilitychange', 'beforeunload', 'DOMContentLoaded', 'readystatechange', 'dragstart',
  'dragover', 'drop',
  // CSS / ARIA / DOM states & attributes
  'hidden', 'visible', 'none', 'block', 'inline', 'inline-block', 'flex', 'grid', 'auto',
  'inherit', 'initial', 'unset', 'relative', 'absolute', 'fixed', 'sticky', 'transparent',
  'currentColor', 'true', 'false', 'yes', 'no', 'on', 'off', 'ltr', 'rtl', 'role',
  'tabindex', 'disabled', 'readonly', 'checked', 'selected', 'required', 'placeholder',
  'href', 'src', 'alt', 'title', 'id', 'class', 'className', 'style', 'text', 'password',
  'email', 'checkbox', 'radio', 'file', 'aria-label', 'aria-hidden', 'aria-expanded',
  'aria-selected', 'aria-disabled', 'active', 'disabled', 'primary', 'secondary',
  // JS / JSON Schema / HTTP / Node tokens
  'string', 'number', 'boolean', 'object', 'function', 'undefined', 'symbol', 'bigint',
  'array', 'null', 'utf8', 'utf-8', 'hex', 'base64', 'json', 'GET', 'POST', 'PUT', 'PATCH',
  'DELETE', 'HEAD', 'OPTIONS', 'http', 'https', 'ws', 'wss', 'localhost', 'production',
  'development', 'test', 'default', 'unknown', 'ok', 'warn', 'info', 'debug',
] as const));

/** Property names that commonly carry closed-world discriminant string literals. */
export const DISCRIMINANT_PROP_NAMES: ReadonlySet<string> = new Set(Object.freeze([
  'kind', 'type', 'status', 'mode', 'state', 'action', 'phase', 'stage',
  'tier', 'variant', 'role', 'severity', 'level', 'reason', 'channel', 'command', 'event',
] as const));

/** DOM/CSS API method names whose string literal arguments are standard DOM tokens. */
export const DOM_CALLEE_NAMES: ReadonlySet<string> = new Set(Object.freeze([
  'createElement', 'createElementNS', 'querySelector', 'querySelectorAll', 'closest',
  'matches', 'addEventListener', 'removeEventListener', 'getAttribute', 'setAttribute',
  'removeAttribute', 'hasAttribute', 'getElementsByClassName', 'getElementsByTagName',
  'getElementById',
] as const));
