import { CONTENT_TYPE, HTTP_METHOD } from '@build-once-spa/contracts/http';
import { USER_AGENT } from '#tracker/httpDefaults.ts';

const JOB_ID_PATTERNS: readonly RegExp[] = [/\/actions\/runs\/\d+\/job\/(\d+)/, /\/jobs\/(\d+)/];

/** Extracts a GitHub Actions job ID from a check-run `detailsUrl` when present. */
export const extractJobIdFromDetailsUrl = (detailsUrl: string): string | undefined => {
  for (const pattern of JOB_ID_PATTERNS) {
    const match = pattern.exec(detailsUrl);
    if (match?.[1]) return match[1];
  }
  return undefined;
};

/** Fetches the trailing `tailLines` lines of a GitHub Actions job log with graceful fallback. */
export const fetchFailedJobLogTail = async (options: {
  readonly apiBase: string;
  readonly owner: string;
  readonly repo: string;
  readonly jobId: string;
  readonly tailLines: number;
  readonly fetchImpl: typeof fetch;
  readonly token?: string;
}): Promise<readonly string[]> => {
  const headers: Record<string, string> = {
    Accept: CONTENT_TYPE.GITHUB_JSON,
    'User-Agent': USER_AGENT,
    ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
  };

  try {
    const url = `${options.apiBase}/repos/${options.owner}/${options.repo}/actions/jobs/${options.jobId}/logs`;
    const res = await options.fetchImpl(url, {
      method: HTTP_METHOD.GET,
      headers,
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) return [];

    const lines = (await res.text()).split(/\r?\n/);
    if (lines.at(-1) === '') lines.pop();
    return options.tailLines > 0 ? lines.slice(-options.tailLines) : [];
  } catch {
    return [];
  }
};
