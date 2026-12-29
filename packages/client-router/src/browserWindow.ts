import type { RouterWindowLike } from './types.ts';

/** Creates a window-like adapter around the browser `window`, preserving live location/history reads. */
export const createDefaultWindow = (): RouterWindowLike | null => {
  if (typeof window === 'undefined') return null;

  const win = window;
  const loc = win.location;

  return {
    location: {
      get pathname() { return loc.pathname; },
      get search() { return loc.search; },
      get hash() { return loc.hash; },
      set hash(nextHash: string) { loc.hash = nextHash; },
      get protocol() { return loc.protocol; },
      get href() { return loc.href; },
      get origin() { return loc.origin; },
      replace: (url: string) => { loc.replace(url); },
      assign: (url: string) => { loc.assign(url); },
    },
    history: {
      get state() { return win.history.state; },
      pushState: (data: unknown, unused: string, url?: string | URL | null) => {
        win.history.pushState(data, unused, url);
      },
      replaceState: (data: unknown, unused: string, url?: string | URL | null) => {
        win.history.replaceState(data, unused, url);
      },
    },
    addEventListener: (type: string, listener: () => void) => { win.addEventListener(type, listener); },
    removeEventListener: (type: string, listener: () => void) => { win.removeEventListener(type, listener); },
  };
};
