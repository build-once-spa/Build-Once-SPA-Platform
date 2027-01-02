import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { isProtectedSettingsPath } from './minerRedactor.ts';
import type { MinedLogEntry, SessionReadResult, SessionSourceKind } from './types.ts';

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const optString = (obj: Record<string, unknown>, key: string): string | undefined =>
  typeof obj[key] === 'string' && obj[key].trim() !== '' ? obj[key] : undefined;

const toIsoTimestamp = (raw: unknown): string => {
  if (typeof raw === 'number' && Number.isFinite(raw)) return new Date(raw).toISOString();
  if (typeof raw === 'string' && raw.trim() !== '') return raw.trim();
  return '1970-01-01T00:00:00.000Z';
};

const normalizeRole = (raw: unknown): MinedLogEntry['role'] => {
  if (raw === 'assistant' || raw === 'model') return 'assistant';
  if (raw === 'tool' || raw === 'function') return 'tool';
  return 'user';
};

const extractEntry = (obj: Record<string, unknown>, source: SessionSourceKind, sessionId: string): MinedLogEntry | null => {
  const text = optString(obj, 'display') ?? optString(obj, 'text') ?? optString(obj, 'content') ?? optString(obj, 'prompt');
  if (!text) return null;

  return {
    source,
    sessionId,
    timestamp: toIsoTimestamp(obj['timestamp'] ?? obj['createdAt']),
    role: normalizeRole(obj['role']),
    text,
  };
};

const parseJsonLines = (raw: string, source: SessionSourceKind, sessionId: string): MinedLogEntry[] => {
  const out: MinedLogEntry[] = [];

  for (const line of raw.split('\n')) {
    if (line.trim() === '') continue;
    try {
      const parsed: unknown = JSON.parse(line);
      if (!isRecord(parsed)) continue;
      const entry = extractEntry(parsed, source, sessionId);
      if (entry) out.push(entry);
    } catch {
      continue;
    }
  }

  return out;
};

const safeReadFile = (filePath: string): { readonly content: string | null; readonly protectedSkipped: boolean } => {
  if (isProtectedSettingsPath(filePath)) return { content: null, protectedSkipped: true };
  if (!existsSync(filePath)) return { content: null, protectedSkipped: false };
  return { content: readFileSync(filePath, 'utf8'), protectedSkipped: false };
};

const walkProtectedGuard = (dir: string, exts: readonly string[]): { readonly files: string[]; readonly skippedProtectedFiles: number } => {
  if (!existsSync(dir)) return { files: [], skippedProtectedFiles: 0 };

  const files: string[] = [];
  let skippedProtectedFiles = 0;

  for (const ent of readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const full = join(dir, ent.name);
    if (ent.isDirectory()) {
      const child = walkProtectedGuard(full, exts);
      files.push(...child.files);
      skippedProtectedFiles += child.skippedProtectedFiles;
      continue;
    }

    if (isProtectedSettingsPath(full)) {
      skippedProtectedFiles += 1;
      continue;
    }
    if (ent.isFile() && exts.some((ext) => ent.name.endsWith(ext))) files.push(full);
  }

  return { files, skippedProtectedFiles };
};

/** Reads local Antigravity (`agy`) history and brain transcripts strictly read-only, skipping protected settings. */
export const readAgySessionEntries = (agyDir: string): SessionReadResult => {
  const scan = walkProtectedGuard(agyDir, ['.jsonl']);
  const entries: MinedLogEntry[] = [];
  let skippedProtectedFiles = scan.skippedProtectedFiles;

  for (const file of scan.files) {
    if (!file.endsWith('history.jsonl') && !file.endsWith('transcript.jsonl')) continue;
    const res = safeReadFile(file);
    if (res.protectedSkipped) {
      skippedProtectedFiles += 1;
      continue;
    }
    if (res.content !== null) entries.push(...parseJsonLines(res.content, 'agy', basename(file)));
  }

  return { entries, skippedProtectedFiles };
};

/** Reads local OpenCode session logs (`*.jsonl` / `*.json`) strictly read-only, skipping protected settings. */
export const readOpenCodeSessionEntries = (openCodeDir: string): SessionReadResult => {
  const scan = walkProtectedGuard(openCodeDir, ['.jsonl', '.json']);
  const entries: MinedLogEntry[] = [];
  let skippedProtectedFiles = scan.skippedProtectedFiles;

  for (const file of scan.files) {
    const res = safeReadFile(file);
    if (res.protectedSkipped) {
      skippedProtectedFiles += 1;
      continue;
    }
    if (res.content === null) continue;

    if (file.endsWith('.jsonl')) {
      entries.push(...parseJsonLines(res.content, 'opencode', basename(file)));
      continue;
    }

    try {
      const parsed: unknown = JSON.parse(res.content);
      const list = Array.isArray(parsed) ? parsed : isRecord(parsed) && Array.isArray(parsed['messages']) ? parsed['messages'] : [parsed];
      for (const item of list) {
        if (!isRecord(item)) continue;
        const entry = extractEntry(item, 'opencode', basename(file));
        if (entry) entries.push(entry);
      }
    } catch {
      continue;
    }
  }

  return { entries, skippedProtectedFiles };
};
