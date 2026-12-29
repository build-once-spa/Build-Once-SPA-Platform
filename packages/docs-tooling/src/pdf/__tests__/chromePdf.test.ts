import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { findChromeExecutable, renderHtmlToPdf, renderMarkdownToPdf } from '@build-once-spa/docs-tooling/pdf';

describe('@build-once-spa/docs-tooling/pdf', () => {
  it('resolves explicit CHROME_PATH and renders HTML and Markdown via mock Chrome executable', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bosp-docs-pdf-'));
    try {
      const mockChrome = path.join(dir, 'mock-chrome.mjs');
      fs.writeFileSync(mockChrome, '#!/usr/bin/env node\nimport fs from "node:fs";\nconst out = process.argv.find((a) => a.startsWith("--print-to-pdf="))?.slice(15);\nif (!out) process.exit(2);\nfs.writeFileSync(out, "%PDF-1.4\\n%mock\\n");\n');
      fs.chmodSync(mockChrome, 0o755);
      assert.equal(findChromeExecutable(undefined, { CHROME_PATH: mockChrome }), mockChrome);
      assert.equal(findChromeExecutable(['/nonexistent/chrome-xyz'], {}), null);
      assert.throws(() => renderHtmlToPdf('<h1>Hi</h1>', path.join(dir, 'fail.pdf'), { chromeCandidates: ['/nonexistent/chrome-xyz'], env: {} }), /not found/);

      const htmlPdf = renderHtmlToPdf('<h1>Hello</h1>', path.join(dir, 'out.pdf'), { chromePath: mockChrome, keepHtml: true });
      assert.ok(htmlPdf.bytes > 0 && fs.readFileSync(htmlPdf.outputPath, 'utf8').startsWith('%PDF-') && htmlPdf.htmlPath && fs.existsSync(htmlPdf.htmlPath));
      const mdPath = path.join(dir, 'note.md');
      fs.writeFileSync(mdPath, '# Note\n\nBody\n');
      assert.ok(fs.existsSync(renderMarkdownToPdf(mdPath, path.join(dir, 'note.pdf'), { chromePath: mockChrome }).outputPath));
      assert.throws(() => renderMarkdownToPdf({ markdown: 'abcdef' }, path.join(dir, 'big.pdf'), { chromePath: mockChrome, maxSourceBytes: 3 }), /maxSourceBytes/);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  });
});
