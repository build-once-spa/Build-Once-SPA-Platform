import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

/** Options controlling Chrome discovery and HTML-to-PDF conversion. */
export interface ChromePdfRenderOptions { readonly chromePath?: string; readonly chromeCandidates?: readonly string[]; readonly timeoutMs?: number; readonly env?: Readonly<Record<string, string | undefined>>; readonly keepHtml?: boolean; readonly htmlPath?: string; }

/** Options controlling Markdown-to-PDF conversion and source size limits. */
export interface MarkdownToPdfOptions extends ChromePdfRenderOptions { readonly title?: string; readonly maxSourceBytes?: number; }

/** Metadata returned after writing a PDF via headless Chrome. */
export interface PdfRenderResult { readonly outputPath: string; readonly bytes: number; readonly durationMs: number; readonly htmlPath?: string; }

const DEFAULT_TIMEOUT_MS = 15_000;
const DEFAULT_MAX_SOURCE_BYTES = 256 * 1024;
/** Ordered system Chrome/Chromium executable candidates probed when `CHROME_PATH` is unset. */
export const SYSTEM_CHROME_CANDIDATES: readonly string[] = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  'google-chrome',
  'chromium',
  'chromium-browser',
];
const escapeHtml = (v: string): string => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const buildMarkdownPrintHtml = (title: string, md: string): string =>
  `<!doctype html><html lang="en"><head><meta charset="utf-8" /><title>${escapeHtml(title)}</title><style>@page{size:letter;margin:0.6in;}body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#111827;line-height:1.5;font-size:11px;}pre{white-space:pre-wrap;word-break:break-word;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:10px;}</style></head><body><pre>${escapeHtml(md)}</pre></body></html>`;

/** Resolves the first available Chrome/Chromium binary path from candidates or `CHROME_PATH` in `env`. */
export const findChromeExecutable = (candidates?: readonly string[], env: Readonly<Record<string, string | undefined>> = {}): string | null => {
  const override = env['CHROME_PATH']?.trim();
  const ordered = candidates ?? (override ? [override, ...SYSTEM_CHROME_CANDIDATES] : SYSTEM_CHROME_CANDIDATES);
  const probeCmd = process.platform === 'win32' ? 'where' : 'which';
  for (const candidate of ordered) {
    if (!candidate) continue;
    if ((candidate.includes('/') || candidate.includes('\\')) && fs.existsSync(candidate)) return candidate;
    const probe = spawnSync(probeCmd, [candidate], { encoding: 'utf8' });
    const resolved = probe.status === 0 ? probe.stdout.split(/\r?\n/)[0]?.trim() : '';
    if (resolved) return resolved;
  }
  return null;
};

/** Renders raw HTML to a PDF file using headless Chrome/Chromium. */
export const renderHtmlToPdf = (html: string, outputPdfPath: string, options: ChromePdfRenderOptions = {}): PdfRenderResult => {
  const chrome = options.chromePath ?? findChromeExecutable(options.chromeCandidates, options.env);
  if (!chrome) throw new Error('Headless Chrome/Chromium executable not found.');
  const resolvedPdf = path.resolve(outputPdfPath);
  fs.mkdirSync(path.dirname(resolvedPdf), { recursive: true });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'openclient-docs-pdf-'));
  const htmlTarget = options.keepHtml ? path.resolve(options.htmlPath ?? resolvedPdf.replace(/\.pdf$/i, '.html')) : path.join(tmpDir, `${path.basename(resolvedPdf, path.extname(resolvedPdf))}.html`);

  const startedAt = Date.now();
  try {
    fs.writeFileSync(htmlTarget, html, 'utf8');
    const args = [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--no-pdf-header-footer',
      `--print-to-pdf=${resolvedPdf}`,
      pathToFileURL(htmlTarget).href,
    ];

    const res = spawnSync(chrome, args, { timeout: options.timeoutMs ?? DEFAULT_TIMEOUT_MS, encoding: 'utf8' });
    if (res.status !== 0 || !fs.existsSync(resolvedPdf)) throw new Error(`Chrome PDF render failed for ${path.basename(resolvedPdf)}: ${res.stderr || `exit ${String(res.status)}`}`);

    return {
      outputPath: resolvedPdf,
      bytes: fs.statSync(resolvedPdf).size,
      durationMs: Date.now() - startedAt,
      ...(options.keepHtml ? { htmlPath: htmlTarget } : {}),
    };
  } finally { fs.rmSync(tmpDir, { recursive: true, force: true }); }
};

/** Renders a Markdown file path or raw `{ markdown }` input to PDF via headless Chrome. */
export const renderMarkdownToPdf = (input: string | { readonly markdown: string }, outputPdfPath: string, options: MarkdownToPdfOptions = {}): PdfRenderResult => {
  const raw = typeof input === 'string' ? fs.readFileSync(path.resolve(input), 'utf8') : input.markdown;
  const maxBytes = options.maxSourceBytes ?? DEFAULT_MAX_SOURCE_BYTES;
  const sourceBytes = Buffer.byteLength(raw, 'utf8');
  if (sourceBytes > maxBytes) throw new Error(`Markdown source (${sourceBytes} bytes) exceeds maxSourceBytes (${maxBytes}).`);
  const title = options.title ?? (typeof input === 'string' ? path.basename(input, path.extname(input)) : 'Document');
  return renderHtmlToPdf(buildMarkdownPrintHtml(title, raw), outputPdfPath, options);
};
