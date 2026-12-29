/** Default Firebase Hosting REST API base URL. */
export const DEFAULT_FIREBASE_API_BASE_URL = 'https://firebasehosting.googleapis.com';

/** Default GitHub REST API base URL. */
export const DEFAULT_GITHUB_API_BASE_URL = 'https://api.github.com';

/** Returns the runtime process environment map from the deploy-cli composition root. */
export const resolveDeployProcessEnv = (): Readonly<Record<string, string | undefined>> => {
  return process.env;
};

/** Resolves an optional Chrome binary path override from the environment. */
export const resolveChromePathEnv = (
  env: Readonly<Record<string, string | undefined>> = resolveDeployProcessEnv(),
): string | undefined => {
  const raw = env['CHROME_PATH']?.trim();
  return raw || undefined;
};

/** Resolves Firebase Hosting REST API endpoint and OAuth token from environment defaults. */
export const resolveFirebaseEnvDefaults = (
  env: Readonly<Record<string, string | undefined>> = resolveDeployProcessEnv(),
): { readonly apiBaseUrl: string; readonly accessToken?: string } => {
  const apiBaseUrl = (env['FIREBASE_HOSTING_LIVE_URL'] ?? DEFAULT_FIREBASE_API_BASE_URL).replace(/\/+$/, '');
  const accessToken = env['GOOGLE_OAUTH_ACCESS_TOKEN'] ?? env['CLOUDSDK_AUTH_ACCESS_TOKEN'];
  return {
    apiBaseUrl,
    ...(accessToken !== undefined ? { accessToken } : {}),
  };
};

/** Resolves GitHub API token from environment defaults (`SYNC_TOKEN` > `GITHUB_TOKEN`). */
export const resolveGitHubTokenEnv = (
  env: Readonly<Record<string, string | undefined>> = resolveDeployProcessEnv(),
): string | undefined => {
  return env['SYNC_TOKEN'] ?? env['GITHUB_TOKEN'];
};

/** Returns true when `AGENTIC_KILL_SWITCH` is enabled (`1` or `true`), halting autonomous mutations. */
export const isAgenticKillSwitchEnv = (
  env: Readonly<Record<string, string | undefined>> = resolveDeployProcessEnv(),
): boolean => {
  const raw = env['AGENTIC_KILL_SWITCH']?.trim().toLowerCase();
  return raw === '1' || raw === 'true';
};
