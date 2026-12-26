import fs from 'node:fs';
import path from 'node:path';
import { scanAbsolutePaths, scanSecrets } from './contextFindings.ts';
import type { AiContextSettings } from './contextTypes.ts';

/** Resolved optional portable bundle configuration (`aiContext.bundle`). */
export type ContextBundleSettings = NonNullable<AiContextSettings['bundle']>;

/** One entry included in a generated portable context bundle. */
export interface ContextBundleEntry {
  readonly path: string;
  readonly heading?: string;
}

/** Deterministic rendered portable context bundle. */
export interface ContextBundleResult {
  readonly output: string;
  readonly bytes: number;
  readonly entries: readonly ContextBundleEntry[];
  readonly sections: number;
}

/** Result of writing (or dry-running) a portable context bundle. */
export interface ContextBundleWriteResult extends ContextBundleResult {
  readonly outputPath: string;
  readonly written: boolean;
}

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

function sanitizeWorkstationPaths(markdown: string): string {
  return markdown.replace(WORKSTATION_PATH, '~');
}

function stripFrontMatter(markdown: string): string {
  const lines = markdown.split('\n');
  if (lines[0]?.trim() !== '---') return markdown.trim();
  const end = lines.slice(1).findIndex((line) => line.trim() === '---');
  if (end < 0) return markdown.trim();
  return lines.slice(end + 2).join('\n').trim();
}

function normalizeBody(markdown: string, stripFrontMatterFlag: boolean): string {
  return sanitizeWorkstationPaths(stripFrontMatterFlag ? stripFrontMatter(markdown) : markdown.trim());
}

function resolvePath(rootDir: string, configured: string): string {
  return path.isAbsolute(configured) ? configured : path.resolve(rootDir, configured);
}

function relativePath(rootDir: string, fullPath: string): string {
  return path.relative(rootDir, fullPath).replace(/\\/g, '/');
}

function walkFiles(dir: string, extensions: readonly string[], recursive: boolean): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (recursive) files.push(...walkFiles(full, extensions, recursive));
    } else if (entry.isFile() && extensions.some((ext) => entry.name.endsWith(ext))) {
      files.push(full);
    }
  }
  return files;
}

function formatHeading(template: string, fullPath: string, rootDir: string, nameOverride?: string): string {
  const file = path.basename(fullPath);
  const name = nameOverride ?? file.replace(/\.[^.]+$/, '');
  return template
    .replaceAll('{name}', name)
    .replaceAll('{path}', relativePath(rootDir, fullPath))
    .replaceAll('{file}', file);
}

function readText(targetPath: string, configuredPath: string): string {
  if (!fs.existsSync(targetPath) || !fs.statSync(targetPath).isFile()) {
    throw new ContextBundleError('source-missing', configuredPath, `Bundle source file not found: ${configuredPath}.`);
  }
  return fs.readFileSync(targetPath, 'utf8');
}

interface SectionBlock {
  readonly heading?: string;
  readonly entries: readonly { readonly entry: ContextBundleEntry; readonly body: string; readonly heading?: string }[];
}

function collectSection(rootDir: string, section: ContextBundleSettings['sections'][number]): SectionBlock {
  const full = resolvePath(rootDir, section.path);
  const strip = section.stripFrontMatter !== false;
  const extensions = section.extensions === undefined ? ['.md'] : [...section.extensions];
  const entries: { entry: ContextBundleEntry; body: string; heading?: string }[] = [];

  if (section.kind === 'file') {
    entries.push({
      entry: { path: section.path, ...(section.heading === undefined ? {} : { heading: section.heading }) },
      body: normalizeBody(readText(full, section.path), strip),
      ...(section.heading === undefined ? {} : { heading: section.heading }),
    });
    return { entries };
  }

  if (!fs.existsSync(full) || !fs.statSync(full).isDirectory()) {
    throw new ContextBundleError('source-missing', section.path, `Bundle source directory not found: ${section.path}.`);
  }

  if (section.kind === 'skills') {
    const skills = fs.readdirSync(full, { withFileTypes: true }).filter((entry) => entry.isDirectory()).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const skill of skills) {
      const skillFile = path.join(full, skill.name, 'SKILL.md');
      if (!fs.existsSync(skillFile)) continue;
      const heading = formatHeading(section.headingTemplate ?? '## Skill Contract: `{name}`', skillFile, rootDir, skill.name);
      entries.push({
        entry: { path: relativePath(rootDir, skillFile), heading },
        body: normalizeBody(fs.readFileSync(skillFile, 'utf8'), strip),
        heading,
      });
    }
  } else {
    const files = walkFiles(full, extensions, section.recursive !== false);
    for (const file of files) {
      const heading = section.headingTemplate === undefined ? undefined : formatHeading(section.headingTemplate, file, rootDir);
      entries.push({
        entry: { path: relativePath(rootDir, file), ...(heading === undefined ? {} : { heading }) },
        body: normalizeBody(fs.readFileSync(file, 'utf8'), strip),
        ...(heading === undefined ? {} : { heading }),
      });
    }
  }

  return { ...(section.heading === undefined ? {} : { heading: section.heading }), entries };
}

function renderSection(block: SectionBlock): string {
  const blocks: string[] = [];
  if (block.heading !== undefined) blocks.push(block.heading.trim());
  for (const item of block.entries) {
    const parts = [item.heading?.trim(), item.body].filter((part): part is string => part !== undefined && part.length > 0);
    blocks.push(parts.join('\n\n'));
  }
  return blocks.join('\n\n');
}

/** Deterministically renders a configured portable context bundle without writing files. */
export function buildContextBundle(rootDir: string, settings: ContextBundleSettings): ContextBundleResult {
  if (settings.sections.length === 0) {
    throw new ContextBundleError('source-missing', 'aiContext.bundle.sections', 'Bundle config requires at least one section.');
  }

  const entries: ContextBundleEntry[] = [];
  const rendered: string[] = [];
  if (settings.header.trim().length > 0) rendered.push(settings.header.trim());
  if (settings.title.trim().length > 0) rendered.push(`# ${settings.title.trim()}`);

  for (const section of settings.sections) {
    const block = collectSection(rootDir, section);
    for (const item of block.entries) entries.push(item.entry);
    const text = renderSection(block);
    if (text.length > 0) rendered.push(text);
  }

  const output = `${rendered.join('\n\n---\n\n')}\n`;
  const findings = [...scanAbsolutePaths(settings.output, output), ...scanSecrets(settings.output, output)];
  if (findings.length > 0) {
    throw new ContextBundleError('unsafe-output', settings.output, `Refusing to emit unsafe bundle: ${findings[0]?.message ?? 'unsafe content'}`);
  }

  return { output, bytes: Buffer.byteLength(output, 'utf8'), entries, sections: settings.sections.length };
}

/** Builds and writes the configured portable bundle (or only reports when `dryRun`). */
export function writeContextBundle(
  rootDir: string,
  settings: ContextBundleSettings,
  options: { readonly dryRun?: boolean } = {},
): ContextBundleWriteResult {
  const result = buildContextBundle(rootDir, settings);
  const outputPath = resolvePath(rootDir, settings.output);
  const written = !options.dryRun;
  if (written) {
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    fs.writeFileSync(outputPath, result.output, 'utf8');
  }
  return { ...result, outputPath, written };
}
