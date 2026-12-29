/** Normalized GitHub pull request REST payload. */
export interface RawGitHubPr {
  readonly title?: string;
  readonly body?: string | null;
  readonly html_url?: string;
  readonly user?: { readonly login?: string };
  readonly head?: { readonly ref?: string };
  readonly base?: { readonly ref?: string };
  readonly labels?: readonly { readonly name?: string }[];
}

/** Normalized GitHub pull request file entry. */
export interface RawGitHubFile {
  readonly filename?: string;
  readonly additions?: number;
  readonly deletions?: number;
  readonly patch?: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

const strField = (obj: Record<string, unknown>, key: string): string | undefined => {
  return typeof obj[key] === 'string' ? obj[key] : undefined;
};

const parseRefField = (raw: unknown): { readonly ref?: string } | undefined => {
  if (!isRecord(raw)) return undefined;
  const ref = strField(raw, 'ref');
  return ref === undefined ? {} : { ref };
};

/** Parses an untrusted GitHub pull request JSON payload into `RawGitHubPr`. */
export const parseGitHubPr = (raw: unknown): RawGitHubPr => {
  if (!isRecord(raw)) return {};

  const title = strField(raw, 'title');
  const htmlUrl = strField(raw, 'html_url');
  const login = isRecord(raw['user']) ? strField(raw['user'], 'login') : undefined;
  const userObj = isRecord(raw['user']) ? (login === undefined ? {} : { login }) : undefined;

  const headObj = parseRefField(raw['head']);
  const baseObj = parseRefField(raw['base']);
  const labels = Array.isArray(raw['labels'])
    ? raw['labels'].filter(isRecord).map((l) => {
        const name = strField(l, 'name');
        return name === undefined ? {} : { name };
      })
    : undefined;

  return {
    ...(title === undefined ? {} : { title }),
    body: typeof raw['body'] === 'string' ? raw['body'] : null,
    ...(htmlUrl === undefined ? {} : { html_url: htmlUrl }),
    ...(userObj === undefined ? {} : { user: userObj }),
    ...(headObj === undefined ? {} : { head: headObj }),
    ...(baseObj === undefined ? {} : { base: baseObj }),
    ...(labels === undefined ? {} : { labels }),
  };
};

/** Parses an untrusted GitHub PR files JSON array into `RawGitHubFile[]`. */
export const parseGitHubFiles = (raw: unknown): readonly RawGitHubFile[] => {
  if (!Array.isArray(raw)) return [];
  return raw.filter(isRecord).map((f) => {
    const filename = strField(f, 'filename');
    const additions = typeof f['additions'] === 'number' ? f['additions'] : undefined;
    const deletions = typeof f['deletions'] === 'number' ? f['deletions'] : undefined;
    const patch = strField(f, 'patch');

    return {
      ...(filename === undefined ? {} : { filename }),
      ...(additions === undefined ? {} : { additions }),
      ...(deletions === undefined ? {} : { deletions }),
      ...(patch === undefined ? {} : { patch }),
    };
  });
};
