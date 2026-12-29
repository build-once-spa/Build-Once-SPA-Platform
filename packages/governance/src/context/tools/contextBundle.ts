import fs from 'node:fs';
import path from 'node:path';
import { scanAbsolutePaths, scanSecrets } from '../contextFindings.ts';
import type { AiContextSettings } from '../types.ts';

/** Resolved optional portable bundle configuration (`aiContext.bundle`). */
export type ContextBundleSettings = NonNullable<AiContextSettings['bundle']>;
/** One entry included in a generated portable context bundle. */
export interface ContextBundleEntry { readonly path: string; readonly heading?: string }
/** Deterministic rendered portable context bundle. */
export interface ContextBundleResult { readonly output: string; readonly bytes: number; readonly entries: readonly ContextBundleEntry[]; readonly sections: number }
/** Result of writing (or dry-running) a portable context bundle. */
export interface ContextBundleWriteResult extends ContextBundleResult { readonly outputPath: string; readonly written: boolean }
/** Stable failure codes for portable bundle generation. */
export type ContextBundleErrorCode = 'source-missing' | 'unsafe-output';

/** Deterministic failure raised when bundle inputs or output violate the contract. */
export class ContextBundleError extends Error {
  readonly code: ContextBundleErrorCode;
  readonly path: string;
  constructor(code: ContextBundleErrorCode, targetPath: string, message: string) {
    super(message);
    this.name = 'ContextBundleError';
    this.code = code;
    this.path = targetPath;
  }
}

const WORKSTATION_PATH = /(?:\/Users\/[A-Za-z0-9._-]+|[A-Za-z]:\\Users\\[A-Za-z0-9._-]+)/g;
const codepoint = (a: { name: string }, b: { name: string }): number => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
const sanitize = (markdown: string): string => markdown.replace(WORKSTATION_PATH, '~');
const resolvePath = (rootDir: string, configured: string): string => (path.isAbsolute(configured) ? configured : path.resolve(rootDir, configured));
const relativePath = (rootDir: string, fullPath: string): string => path.relative(rootDir, fullPath).replace(/\\/g, '/');

const stripFrontMatter = (markdown: string): string => {
  const lines = markdown.split('\n');
  if (lines[0]?.trim() !== '---') return markdown.trim();
  const end = lines.slice(1).findIndex((line) => line.trim() === '---');
  return (end < 0 ? lines : lines.slice(end + 2)).join('\n').trim();
};

const walkFiles = (dir: string, extensions: readonly string[], recursive: boolean): string[] => {
  const entries = fs.readdirSync(dir, { withFileTypes: true }).sort(codepoint);
  return entries.flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return recursive ? walkFiles(full, extensions, recursive) : [];
    return entry.isFile() && extensions.some((ext) => entry.name.endsWith(ext)) ? [full] : [];
  });
};

const formatHeading = (template: string, fullPath: string, rootDir: string, nameOverride?: string): string => {
  const file = path.basename(fullPath);
  return template
    .replaceAll('{name}', nameOverride ?? file.replace(/\.[^.]+$/, ''))
    .replaceAll('{path}', relativePath(rootDir, fullPath))
    .replaceAll('{file}', file);
};

const readText = (targetPath: string, configuredPath: string): string => {
  if (!fs.existsSync(targetPath) || !fs.statSync(targetPath).isFile()) {
    throw new ContextBundleError('source-missing', configuredPath, `Bundle source file not found: ${configuredPath}.`);
  }
  return fs.readFileSync(targetPath, 'utf8');
};

interface RenderedItem { readonly entry: ContextBundleEntry; readonly body: string; readonly heading?: string }
interface SectionBlock { readonly heading?: string; readonly items: readonly RenderedItem[] }

const collectSection = (rootDir: string, section: ContextBundleSettings['sections'][number]): SectionBlock => {
  const full = resolvePath(rootDir, section.path);
  const strip = section.stripFrontMatter !== false;
  const extensions = section.extensions === undefined ? ['.md'] : [...section.extensions];
  const item = (filePath: string, entryPath: string, heading?: string, bodyOverride?: string): RenderedItem => {
    const body = bodyOverride ?? fs.readFileSync(filePath, 'utf8');
    const normalized = sanitize(strip ? stripFrontMatter(body) : body.trim());
    return { entry: { path: entryPath, ...(heading === undefined ? {} : { heading }) }, body: normalized, ...(heading === undefined ? {} : { heading }) };
  };

  if (section.kind === 'file') return { items: [item(full, section.path, section.heading, readText(full, section.path))] };

  if (!fs.existsSync(full) || !fs.statSync(full).isDirectory()) {
    throw new ContextBundleError('source-missing', section.path, `Bundle source directory not found: ${section.path}.`);
  }
  const heading = section.heading === undefined ? {} : { heading: section.heading };

  if (section.kind === 'skills') {
    const items = fs.readdirSync(full, { withFileTypes: true }).filter((entry) => entry.isDirectory()).sort(codepoint).flatMap((skill) => {
      const skillFile = path.join(full, skill.name, 'SKILL.md');
      if (!fs.existsSync(skillFile)) return [];
      const title = formatHeading(section.headingTemplate ?? '## Skill Contract: `{name}`', skillFile, rootDir, skill.name);
      return [item(skillFile, relativePath(rootDir, skillFile), title)];
    });
    return { ...heading, items };
  }

  const items = walkFiles(full, extensions, section.recursive !== false).map((file) => {
    const title = section.headingTemplate === undefined ? undefined : formatHeading(section.headingTemplate, file, rootDir);
    return item(file, relativePath(rootDir, file), title);
  });
  return { ...heading, items };
};

const renderSection = (block: SectionBlock): string => {
  const parts = block.items.map((item) => [item.heading?.trim(), item.body].filter((p): p is string => p !== undefined && p.length > 0).join('\n\n'));
  return [block.heading?.trim(), ...parts].filter((p): p is string => p !== undefined && p.length > 0).join('\n\n');
};

/** Deterministically renders a configured portable context bundle without writing files. */
export const buildContextBundle = (rootDir: string, settings: ContextBundleSettings): ContextBundleResult => {
  if (settings.sections.length === 0) {
    throw new ContextBundleError('source-missing', 'aiContext.bundle.sections', 'Bundle config requires at least one section.');
  }
  const blocks = settings.sections.map((section) => collectSection(rootDir, section));
  const entries = blocks.flatMap((block) => block.items.map((item) => item.entry));

  const rendered = [
    settings.header.trim(),
    settings.title.trim().length > 0 ? `# ${settings.title.trim()}` : '',
    ...blocks.map(renderSection),
  ].filter((part) => part.length > 0);
  const output = `${rendered.join('\n\n---\n\n')}\n`;

  const findings = [...scanAbsolutePaths(settings.output, output), ...scanSecrets(settings.output, output)];
  if (findings.length > 0) {
    throw new ContextBundleError('unsafe-output', settings.output, `Refusing to emit unsafe bundle: ${findings[0]?.message ?? 'unsafe content'}`);
  }
  return { output, bytes: Buffer.byteLength(output, 'utf8'), entries, sections: settings.sections.length };
};

/** Builds and writes the configured portable bundle (or only reports when `dryRun`). */
export const writeContextBundle = (rootDir: string, settings: ContextBundleSettings, options: { readonly dryRun?: boolean } = {}): ContextBundleWriteResult => {
  const result = buildContextBundle(rootDir, settings);
  const outputPath = resolvePath(rootDir, settings.output);
  const written = !options.dryRun;
  if (written) {
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    fs.writeFileSync(outputPath, result.output, 'utf8');
  }
  return { ...result, outputPath, written };
};
