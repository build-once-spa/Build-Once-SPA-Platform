/**
 * Extracts `modulepreload` link hrefs and relative `./*.js` entry module script
 * sources from Vite-emitted HTML so `transformAppShellHtml` can emit preloads.
 */
export const extractModulePreloadHrefs = (html: string): string[] => {
  const hrefs: string[] = [];

  for (const match of html.matchAll(/<link\b[^>]*\brel=["']modulepreload["'][^>]*\bhref=["']([^"']+)["'][^>]*>/gi)) {
    if (match[1]) hrefs.push(match[1]);
  }
  for (const match of html.matchAll(/<script\b[^>]*\btype=["']module["'][^>]*\bsrc=["'](\.\/[^"']+\.js)["'][^>]*>/gi)) {
    if (match[1]) hrefs.push(match[1]);
  }

  return hrefs;
};

/**
 * Rewrites static `./*.js` module scripts, `./*.css` stylesheets, and `./*.js`
 * `modulepreload` links to resolve dynamically via `window.<resolverName>(relPath)`.
 */
export const rewriteStaticPreloadTags = (html: string, resolverName: string): string => {
  const withScripts = html.replace(
    /<script\b[^>]*\btype=["']module["'][^>]*\bsrc=["']\.\/([^"']+\.js)["'][^>]*><\/script>/gi,
    (_match, relPath: string) =>
      `<script>(function(){var s=document.createElement('script');s.type='module';s.src=window.${resolverName}(${JSON.stringify(relPath)});document.head.appendChild(s);})();</script>`,
  );

  const withStyles = withScripts.replace(
    /<link\b[^>]*\brel=["']stylesheet["'][^>]*\bhref=["']\.\/([^"']+\.css)["'][^>]*\/?>/gi,
    (_match, relPath: string) =>
      `<script>(function(){var l=document.createElement('link');l.rel='stylesheet';l.href=window.${resolverName}(${JSON.stringify(relPath)});document.head.appendChild(l);})();</script>`,
  );

  return withStyles.replace(
    /<link\b[^>]*\brel=["']modulepreload["'][^>]*\bhref=["']\.\/([^"']+\.js)["'][^>]*\/?>/gi,
    (_match, relPath: string) =>
      `<script>(function(){var l=document.createElement('link');l.rel='modulepreload';l.href=window.${resolverName}(${JSON.stringify(relPath)});document.head.appendChild(l);})();</script>`,
  );
};
