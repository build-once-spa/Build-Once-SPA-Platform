/** Result returned by `injectPreviewUrlIntoBody`. */
export interface InjectPreviewUrlResult {
  readonly body: string;
  readonly updated: boolean;
}

const TESTING_HEADING_RE = /^##\s+Testing\s+Instructions\b.*$/mi;
export const PLACEHOLDER_URL_RE = /https?:\/\/[^\s)`]*<[^>]+>[^\s)`]*/i;
const PREVIEW_LINE_RE = /^(\*\*Deployed(?: Ephemeral)? Preview URL:\*\*)\s*.+$/mi;
const MANIFEST_LINE_RE = /^(\*\*Build Provenance Manifest:\*\*)\s*.+$/mi;

/** Extracts the `## Testing Instructions` section boundaries and content from a PR/MR body. */
export const extractTestingSection = (body: string): {
  readonly start: number;
  readonly end: number;
  readonly headingEnd: number;
  readonly content: string;
} | null => {
  const match = TESTING_HEADING_RE.exec(body);
  if (!match || match.index === undefined) return null;

  const headingEnd = match.index + match[0].length;
  const rest = body.slice(headingEnd);
  const nextHeading = /\n##\s+/.exec(rest);
  const end = nextHeading ? headingEnd + nextHeading.index : body.length;

  return {
    start: match.index,
    end,
    headingEnd,
    content: body.slice(headingEnd, end),
  };
};

/** Idempotently injects or replaces the deployed ephemeral preview URL inside `## Testing Instructions`. */
export const injectPreviewUrlIntoBody = (
  body: string,
  previewUrl: string,
  manifestUrl?: string,
): InjectPreviewUrlResult => {
  const section = extractTestingSection(body);
  if (!section) return { body, updated: false };

  let nextContent = section.content;
  const trimmedPreview = previewUrl.trim();
  const trimmedManifest = manifestUrl?.trim();

  if (PREVIEW_LINE_RE.test(nextContent)) {
    nextContent = nextContent.replace(PREVIEW_LINE_RE, `$1 ${trimmedPreview}`);
  } else if (PLACEHOLDER_URL_RE.test(nextContent)) {
    nextContent = nextContent.replace(PLACEHOLDER_URL_RE, trimmedPreview);
  } else if (!nextContent.includes(trimmedPreview)) {
    const manifestLine = trimmedManifest ? `\n**Build Provenance Manifest:** ${trimmedManifest}` : '';
    nextContent = `\n\n**Deployed Ephemeral Preview URL:** ${trimmedPreview}${manifestLine}\n${nextContent.replace(/^\n+/, '\n')}`;
  }

  if (trimmedManifest && MANIFEST_LINE_RE.test(nextContent)) {
    nextContent = nextContent.replace(MANIFEST_LINE_RE, `$1 ${trimmedManifest}`);
  }

  const nextBody = `${body.slice(0, section.headingEnd)}${nextContent}${body.slice(section.end)}`;
  return { body: nextBody, updated: nextBody !== body };
};
