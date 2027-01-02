import type { AgentToolingPin, ParsedSkillFrontmatter } from './types.ts';

const FRONTMATTER_RE = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/;
const MD_LINK_RE = /(?<!!)\[[^\]]*\]\(([^)]+)\)/g;
const BACKTICK_PATH_RE = /`([^`\n]+)`/g;
const USES_LOCAL_RE = /^\s*uses:\s*['"]?(\.[^'"\s]+)['"]?/gm;
const SCRIPT_RUNNER_RE = /\b(?:node|tsx|bash|sh|python3?)\s+([./A-Za-z0-9_-]+\.(?:ts|mts|js|mjs|sh|py))\b/g;
const CLI_CMD_RE = /\b(?:npx\s+)?build-once-agentic\s+([a-z][a-z0-9-]*(?:\s+[a-z][a-z0-9-]*)?)/g;

const isTemplateOrRemote = (target: string): boolean =>
  /^(?:https?:\/\/|mailto:|file:\/\/|data:|#|<|\$|\{)/.test(target) ||
  target.includes('*') ||
  target.includes('${') ||
  target.includes('<') ||
  target.includes('>');

const cleanRelTarget = (raw: string): string | null => {
  const withoutFrag = (raw.trim().split('#')[0] ?? '').split('?')[0] ?? '';
  const trimmed = withoutFrag.replace(/^['"]|['"]$/g, '').trim();
  if (!trimmed || isTemplateOrRemote(trimmed) || trimmed.startsWith('/')) return null;
  if (!trimmed.includes('/') && !/\.(?:md|ts|mts|js|mjs|cjs|json|ya?ml|sh|py)$/.test(trimmed)) return null;
  if (/^(?:node|npm|npx|git|gh):/.test(trimmed) || /\s/.test(trimmed)) return null;
  return trimmed;
};

/** Parses `SKILL.md` frontmatter and verifies required `name` and `description` fields. */
export const parseSkillFrontmatter = (content: string): ParsedSkillFrontmatter => {
  const match = FRONTMATTER_RE.exec(content);
  if (!match) {
    return {
      valid: false,
      fields: {},
      missingFields: ['frontmatter', 'name', 'description'],
      body: content,
    };
  }

  const fields: Record<string, string> = {};
  for (const line of (match[1] ?? '').split(/\r?\n/)) {
    const colonIdx = line.indexOf(':');
    if (colonIdx <= 0) continue;
    const key = line.slice(0, colonIdx).trim();
    const val = line.slice(colonIdx + 1).trim().replace(/^['"]|['"]$/g, '');
    if (key && val) fields[key] = val;
  }

  const missingFields = ['name', 'description'].filter((k) => !fields[k]);
  return {
    valid: missingFields.length === 0,
    fields,
    missingFields,
    body: match[2] ?? '',
  };
};

/** Extracts relative file and script path references from Markdown, YAML, or command text. */
export const extractPathsFromText = (text: string): readonly string[] => {
  const found = new Set<string>();
  const stripped = text.replace(/^```[\s\S]*?^```/gm, (block) => {
    for (const m of block.matchAll(SCRIPT_RUNNER_RE)) {
      const cleaned = cleanRelTarget(m[1] ?? '');
      if (cleaned) found.add(cleaned);
    }
    return '';
  });

  for (const m of stripped.matchAll(MD_LINK_RE)) {
    const cleaned = cleanRelTarget(m[1] ?? '');
    if (cleaned) found.add(cleaned);
  }

  for (const m of stripped.matchAll(BACKTICK_PATH_RE)) {
    const inner = (m[1] ?? '').trim();
    if (inner.includes('/') || /\.(?:md|ts|mts|js|mjs|json|ya?ml|sh|py)$/.test(inner)) {
      const cleaned = cleanRelTarget(inner);
      if (cleaned) found.add(cleaned);
    }
  }

  for (const m of text.matchAll(USES_LOCAL_RE)) {
    const cleaned = cleanRelTarget(m[1] ?? '');
    if (cleaned) found.add(cleaned);
  }

  for (const m of text.matchAll(SCRIPT_RUNNER_RE)) {
    const cleaned = cleanRelTarget(m[1] ?? '');
    if (cleaned) found.add(cleaned);
  }

  return [...found].sort();
};

/** Extracts declared RFC, manifest, and package version pins from frontmatter and body text. */
export const extractPinsFromText = (
  text: string,
  frontmatter: Readonly<Record<string, string>> = {},
): readonly AgentToolingPin[] => {
  const pins = new Map<string, AgentToolingPin>();
  const addPin = (target: string, version: string, raw: string): void => {
    const normTarget = target.toLowerCase();
    pins.set(`${normTarget}:${version}`, { target: normTarget, version, raw });
  };

  for (const [k, v] of Object.entries(frontmatter)) {
    if (/^(?:rfc|rfc-pin|manifest|manifest-pin|pin)$/i.test(k) && /v?\d+\.\d+/.test(v)) {
      const target = k.toLowerCase().includes('manifest') ? 'manifest' : 'rfc-001';
      addPin(target, v, `${k}: ${v}`);
    }
  }

  for (const m of text.matchAll(/\b(rfc-\d+|manifest)\s*(?:=|@|:|\s)\s*(v\d+\.\d+(?:\.\d+)?)\b/gi)) {
    const target = m[1] ?? '';
    const version = m[2] ?? '';
    if (target && version) addPin(target, version, m[0]);
  }
  for (const m of text.matchAll(/(@[a-z0-9-]+\/[a-z0-9-]+)@(\d+\.\d+\.\d+(?:-[a-z0-9.]+)?)/gi)) {
    const target = m[1] ?? '';
    const version = m[2] ?? '';
    if (target && version) addPin(target, version, m[0]);
  }

  return [...pins.values()];
};

/** Extracts `build-once-agentic <command>` CLI references from documentation or scripts. */
export const extractCliCommandsFromText = (text: string): readonly string[] => {
  const cmds = new Set<string>();
  for (const m of text.matchAll(CLI_CMD_RE)) {
    const cmd = (m[1] ?? '').trim();
    if (cmd) cmds.add(cmd);
  }
  return [...cmds].sort();
};
