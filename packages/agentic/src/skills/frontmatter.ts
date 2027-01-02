import { existsSync } from 'node:fs';
import path from 'node:path';
import { readSkillsRuntimeEnv } from './defaults.ts';
import type { SkillCompatibilityContext, SkillCompatibilitySpec, SkillFrontmatterParseResult } from './types.ts';

const unquote = (raw: string): string => ((raw = raw.trim()).startsWith('"') && raw.endsWith('"')) || (raw.startsWith("'") && raw.endsWith("'")) ? raw.slice(1, -1) : raw;
const parseList = (val: unknown): readonly string[] | undefined => Array.isArray(val) ? val.map((v) => String(v).trim()).filter(Boolean) : typeof val === 'string' && val.trim() ? val.trim().split(/[\s,]+/).filter(Boolean) : undefined;
const parseScalar = (raw: string): unknown => raw.startsWith('[') && raw.endsWith(']') ? raw.slice(1, -1).split(',').map(unquote).filter(Boolean) : raw === 'true' ? true : raw === 'false' ? false : unquote(raw);
const parseYamlBlock = (block: string): Record<string, unknown> => {
  const out: Record<string, unknown> = {};
  const lines: string[] = block.split(/\r?\n/);

  for (let i = 0; i < lines.length; i += 1) {
    const m = /^([A-Za-z0-9_-]+)\s*:\s*(.*)$/.exec(lines[i] ?? '');
    if (!m?.[1]) continue;

    const rest = (m[2] ?? '').trim();

    if (/^[>|]-?$/.test(rest)) {
      const buf: string[] = [];
      while (i + 1 < lines.length && /^\s+/.test(lines[i + 1] ?? '')) buf.push((lines[++i] ?? '').trim());
      out[m[1]] = buf.join(rest.startsWith('|') ? '\n' : ' ');
    } else if (rest) out[m[1]] = parseScalar(rest);
    else {
      const list: string[] = [];
      const map: Record<string, unknown> = {};

      while (i + 1 < lines.length && /^\s+/.test(lines[i + 1] ?? '')) {
        const sub = (lines[++i] ?? '').trim();
        if (sub.startsWith('- ')) list.push(unquote(sub.slice(2)));
        else {
          const kv = /^([A-Za-z0-9_-]+)\s*:\s*(.*)$/.exec(sub);
          if (kv?.[1]) map[kv[1]] = parseScalar((kv[2] ?? '').trim());
        }
      }

      out[m[1]] = list.length ? list : map;
    }
  }

  return out;
};
const toCompat = (raw: unknown): SkillCompatibilitySpec => {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return {};

  const minNode = typeof Reflect.get(raw, 'minNode') === 'string' ? String(Reflect.get(raw, 'minNode')) : undefined;
  const net = Reflect.get(raw, 'networkRequired');
  const harnesses = parseList(Reflect.get(raw, 'harnesses'));
  const requiredBins = parseList(Reflect.get(raw, 'requiredBins'));
  const requiredPackages = parseList(Reflect.get(raw, 'requiredPackages'));
  const os = parseList(Reflect.get(raw, 'os'));

  return {
    ...(minNode ? { minNode } : {}),
    ...(harnesses ? { harnesses } : {}),
    ...(requiredBins ? { requiredBins } : {}),
    ...(requiredPackages ? { requiredPackages } : {}),
    ...(os ? { os } : {}),
    ...(typeof net === 'boolean' ? { networkRequired: net } : {}),
  };
};

/** Parses `agentskills.io` `SKILL.md` YAML frontmatter and structured compatibility constraints. */
export const parseSkillFrontmatter = (raw: string): SkillFrontmatterParseResult => {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(raw);
  if (!match) return {
    ok: false,
    compatibility: {},
    body: raw,
    errors: ['Missing YAML frontmatter delimiters (---).'],
  };

  const data = parseYamlBlock(match[1] ?? '');
  const body = match[2] ?? '';
  const name = typeof data['name'] === 'string' ? data['name'].trim() : '';
  const description = typeof data['description'] === 'string' ? data['description'].trim() : '';
  const errors = [...(!name ? ['Frontmatter missing required "name" field.'] : []), ...(!description ? ['Frontmatter missing required "description" field.'] : [])];

  if (errors.length) return {
    ok: false,
    compatibility: {},
    body,
    errors,
  };
  const license = typeof data['license'] === 'string' ? data['license'] : undefined;
  const rawCompat = data['compatibility'];
  const rawMeta = data['metadata'];
  const compatibility = toCompat(rawCompat);

  const compatField = typeof rawCompat === 'string' ? rawCompat : Object.keys(compatibility).length ? compatibility : undefined;
  const metadata = typeof rawMeta === 'object' && rawMeta !== null && !Array.isArray(rawMeta) ? Object.fromEntries(Object.entries(rawMeta).map(([k, v]) => [k, String(v)])) : undefined;
  const allowedTools = parseList(data['allowed-tools'] ?? data['allowedTools']);

  return {
    ok: true,
    compatibility,
    body,
    errors: [],
    frontmatter: {
      name,
      description,
      ...(license ? { license } : {}),
      ...(compatField !== undefined ? { compatibility: compatField } : {}),
      ...(metadata ? { metadata } : {}),
      ...(allowedTools ? { allowedTools } : {}),
    },
  };
};
const semverAtLeast = (curStr: string, minStr: string): boolean => {
  const parse = (s: string) => s.trim().replace(/^(?:v|>=)/, '').split('.').map((n) => Number.parseInt(n, 10) || 0);
  const cur = parse(curStr);
  const req = parse(minStr);
  for (let i = 0; i < 3; i += 1) {
    const c = cur[i] ?? 0;
    const r = req[i] ?? 0;
    if (c !== r) return c > r;
  }
  return true;
};

/** Evaluates `SkillCompatibilitySpec` against runtime Node, OS, harness, binary, package, and network constraints. */
export const evaluateSkillCompatibility = (spec: SkillCompatibilitySpec, ctx: SkillCompatibilityContext = {}): { readonly compatible: boolean; readonly reasons: readonly string[] } => {
  const reasons: string[] = [];
  const nodeVer = ctx.nodeVersion ?? process.versions.node;
  const plat = ctx.platform ?? process.platform;
  const hasBin = ctx.hasBin ?? ((b: string) => (readSkillsRuntimeEnv()['PATH'] ?? '').split(path.delimiter).some((d) => d && existsSync(path.join(d, b))));
  if (spec.minNode && !semverAtLeast(nodeVer, spec.minNode)) reasons.push(`requires Node >= ${spec.minNode} (found ${nodeVer})`);
  if (spec.os?.length && !spec.os.includes(plat)) reasons.push(`requires OS [${spec.os.join(', ')}] (found ${plat})`);

  if (spec.harnesses?.length && ctx.harnessId && !spec.harnesses.includes(ctx.harnessId)) reasons.push(`targets harnesses [${spec.harnesses.join(', ')}] (skipped for ${ctx.harnessId})`);
  for (const bin of spec.requiredBins ?? []) if (!hasBin(bin)) reasons.push(`missing required binary "${bin}"`);
  for (const pkg of spec.requiredPackages ?? []) if (ctx.hasPackage && !ctx.hasPackage(pkg)) reasons.push(`missing required package "${pkg}"`);
  if (spec.networkRequired && ctx.offline) reasons.push('requires network access (offline mode active)');
  return { compatible: reasons.length === 0, reasons };
};
