import {
  compareAscii,
  findMatchingDelimiter,
  normalizeDeclText,
  parseEnumMembers,
  parseObjectMembers,
  parseParameters,
} from './dtsParseHelpers.ts';
import {
  API_SURFACE_SCHEMA_VERSION,
  ApiSurfaceError,
  type ApiExportEntry,
  type ApiSurfaceSnapshot,
} from './types.ts';

/** Options for extracting a deterministic API surface snapshot from `.d.ts` source text. */
export interface ExtractApiSurfaceOptions {
  readonly dtsContent: string;
  readonly entryFile?: string;
  readonly packageName?: string;
}

const extractDeprecationTag = (textBefore: string): string | undefined => {
  const commentMatch = /\/\*\*([\s\S]*?)\*\/\s*$/.exec(textBefore);
  if (!commentMatch) return undefined;
  const depMatch = /@deprecated(?:\s+([^\n*]+))?/.exec(commentMatch[1] ?? '');
  if (!depMatch) return undefined;
  return (depMatch[1] ?? 'Deprecated').trim();
};

const parseFunctionDecl = (
  name: string,
  restAfterName: string,
  deprecated?: string,
): ApiExportEntry | null => {
  const openParen = restAfterName.indexOf('(');
  if (openParen < 0) return null;
  const closeParen = findMatchingDelimiter(restAfterName, openParen, '(', ')');
  if (closeParen < 0) return null;

  const generics = restAfterName.slice(0, openParen).trim();
  const rawParams = restAfterName.slice(openParen + 1, closeParen);
  const afterParen = restAfterName.slice(closeParen + 1).trim();
  const colonIdx = afterParen.indexOf(':');
  const semiIdx = afterParen.indexOf(';', Math.max(0, colonIdx));
  const rawReturn = colonIdx >= 0
    ? afterParen.slice(colonIdx + 1, semiIdx >= 0 ? semiIdx : afterParen.length).trim()
    : 'void';
  const parameters = parseParameters(rawParams);
  const returnType = normalizeDeclText(rawReturn);
  const signature = `${generics}(${parameters.map((p) => `${p.rest ? '...' : ''}${p.name}${p.optional ? '?' : ''}: ${p.type}`).join(', ')}) => ${returnType}`;

  return {
    name,
    kind: 'function',
    signature,
    parameters,
    returnType,
    ...(deprecated !== undefined ? { deprecated } : {}),
  };
};

/** Extracts a deterministic, sorted API surface snapshot from TypeScript `.d.ts` declarations. */
export const extractApiSurface = (options: ExtractApiSurfaceOptions): ApiSurfaceSnapshot => {
  const { dtsContent, entryFile = 'index.d.ts', packageName } = options;
  if (typeof dtsContent !== 'string' || dtsContent.trim().length === 0) {
    throw new ApiSurfaceError('INVALID_DTS_INPUT', 'Declaration (.d.ts) content must be a non-empty string.');
  }

  const exportsMap = new Map<string, ApiExportEntry>();
  const declRegex = /^export\s+(?:declare\s+)?(?:(abstract)\s+)?(function|const|let|var|class|interface|type|enum)\s+([A-Za-z_$][\w$]*)/gm;

  for (const match of dtsContent.matchAll(declRegex)) {
    const startIdx = match.index ?? 0;
    const rawKind = match[2] ?? '';
    const name = match[3] ?? '';
    const deprecated = extractDeprecationTag(dtsContent.slice(0, startIdx));
    const tail = dtsContent.slice(startIdx + match[0].length);

    if (rawKind === 'function') {
      const entry = parseFunctionDecl(name, tail, deprecated);
      if (entry) exportsMap.set(name, entry);
      continue;
    }

    if (rawKind === 'const' || rawKind === 'let' || rawKind === 'var') {
      const semiIdx = tail.indexOf(';');
      const raw = tail.slice(0, semiIdx >= 0 ? semiIdx : tail.indexOf('\n')).trim();
      const typeStr = raw.startsWith(':') ? normalizeDeclText(raw.slice(1)) : 'unknown';
      exportsMap.set(name, {
        name,
        kind: 'const',
        signature: typeStr,
        ...(deprecated !== undefined ? { deprecated } : {}),
      });
      continue;
    }

    if (rawKind === 'interface' || rawKind === 'class' || rawKind === 'enum') {
      const openBrace = tail.indexOf('{');
      const closeBrace = openBrace >= 0 ? findMatchingDelimiter(tail, openBrace, '{', '}') : -1;
      const body = closeBrace > openBrace ? tail.slice(openBrace + 1, closeBrace) : '';
      const members = rawKind === 'enum' ? parseEnumMembers(body) : parseObjectMembers(body);
      const kind = rawKind === 'enum' ? 'enum' : rawKind === 'class' ? 'class' : 'interface';
      const signature = `${kind} { ${members.map((m) => `${m.readonly ? 'readonly ' : ''}${m.name}${m.optional ? '?' : ''}: ${m.type}`).join('; ')} }`;
      exportsMap.set(name, {
        name,
        kind,
        signature,
        members,
        ...(deprecated !== undefined ? { deprecated } : {}),
      });
      continue;
    }

    if (rawKind === 'type') {
      const eqIdx = tail.indexOf('=');
      const semiIdx = tail.indexOf(';', Math.max(0, eqIdx));
      const rhs = eqIdx >= 0 ? tail.slice(eqIdx + 1, semiIdx >= 0 ? semiIdx : tail.length).trim() : 'unknown';
      const isObj = rhs.startsWith('{') && rhs.endsWith('}');
      const members = isObj ? parseObjectMembers(rhs.slice(1, -1)) : undefined;
      const signature = members
        ? `{ ${members.map((m) => `${m.readonly ? 'readonly ' : ''}${m.name}${m.optional ? '?' : ''}: ${m.type}`).join('; ')} }`
        : normalizeDeclText(rhs);
      exportsMap.set(name, {
        name,
        kind: 'type',
        signature,
        ...(members ? { members } : {}),
        ...(deprecated !== undefined ? { deprecated } : {}),
      });
    }
  }

  return {
    schemaVersion: API_SURFACE_SCHEMA_VERSION,
    ...(packageName !== undefined ? { packageName } : {}),
    entryFile,
    exports: [...exportsMap.values()].sort((a, b) => compareAscii(a.name, b.name)),
  };
};
