import { CONTENT_TYPE, HTTP_METHOD } from '@build-once-spa/contracts/http';
import { USER_AGENT } from '../httpDefaults.ts';
import { PROVIDER_DEFAULTS } from '../providerDefaults.ts';
import type { TrackerFetchLike } from '../types/tracker.ts';

/** Option entry in a ProjectV2 single-select field. */
export interface ProjectOption {
  readonly id?: string;
  readonly name?: string;
}

/** Normalized ProjectV2 item node parsed from GraphQL response. */
export interface ProjectV2ItemNode {
  readonly id?: string;
  readonly statusOptionId?: string;
  readonly verificationOptionId?: string;
  readonly projectId?: string;
  readonly statusFieldId?: string;
  readonly statusOptions?: readonly ProjectOption[];
  readonly verificationFieldId?: string;
  readonly verificationOptions?: readonly ProjectOption[];
}

export const PROJECT_ITEMS_QUERY =
  'query($owner:String!,$repo:String!,$number:Int!){repository(owner:$owner,name:$repo){issue(number:$number){projectItems(first:10){nodes{id statusValue:fieldValueByName(name:"Status"){... on ProjectV2ItemFieldSingleSelectValue{optionId}} verificationValue:fieldValueByName(name:"Verification"){... on ProjectV2ItemFieldSingleSelectValue{optionId}} project{id field(name:"Status"){... on ProjectV2SingleSelectField{id options{id name}}} verificationField:field(name:"Verification"){... on ProjectV2SingleSelectField{id options{id name}}}}}}}}}';

export const UPDATE_STATUS_MUTATION =
  'mutation($projectId:ID!,$itemId:ID!,$fieldId:ID!,$optionId:String!){updateProjectV2ItemFieldValue(input:{projectId:$projectId,itemId:$itemId,fieldId:$fieldId,value:{singleSelectOptionId:$optionId}}){projectV2Item{id}}}';

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

/** Resolves the GitHub GraphQL endpoint URL from an API base URL. */
export const deriveProjectGraphqlUrl = (apiBaseUrl?: string): string => {
  const base = (apiBaseUrl ?? PROVIDER_DEFAULTS.githubApiBaseUrl).replace(/\/+$/, '');
  return base.endsWith('/api/v3') ? `${base.slice(0, -3)}/graphql` : `${base}/graphql`;
};

const parseFieldOptions = (rawField: unknown): { readonly id?: string; readonly options: readonly ProjectOption[] } => {
  if (!isRecord(rawField)) return { options: [] };
  const id = typeof rawField['id'] === 'string' ? rawField['id'] : undefined;
  const options = Array.isArray(rawField['options'])
    ? rawField['options'].filter(isRecord).map((o) => ({
      ...(typeof o['id'] === 'string' ? { id: o['id'] } : {}),
      ...(typeof o['name'] === 'string' ? { name: o['name'] } : {}),
    }))
    : [];
  return { ...(id === undefined ? {} : { id }), options };
};

/** Extracts scope errors and normalized `ProjectV2ItemNode` items from a GraphQL payload. */
export const extractProjectErrorsAndNodes = (raw: unknown): {
  readonly scopeError?: string;
  readonly nodes: readonly ProjectV2ItemNode[];
} => {
  if (!isRecord(raw)) return { nodes: [] };

  const errors = Array.isArray(raw['errors']) ? raw['errors'].filter(isRecord) : [];
  let scopeError: string | undefined;
  for (const err of errors) {
    const code = typeof err['type'] === 'string' ? err['type'].toUpperCase() : '';
    const msg = typeof err['message'] === 'string' ? err['message'] : '';
    if (code === 'FORBIDDEN' || code === 'INSUFFICIENT_SCOPES' || code === 'RESOURCE_NOT_ACCESSIBLE' || /(?:insufficient|forbidden|project|not accessible|scope)/i.test(msg)) {
      scopeError = msg || code;
      break;
    }
  }

  const data = isRecord(raw['data']) ? raw['data'] : undefined;
  const repo = data && isRecord(data['repository']) ? data['repository'] : undefined;
  const issue = repo && isRecord(repo['issue']) ? repo['issue'] : undefined;

  const projectItems = issue && isRecord(issue['projectItems']) ? issue['projectItems'] : undefined;
  const rawNodes = projectItems && Array.isArray(projectItems['nodes']) ? projectItems['nodes'] : [];

  const nodes: ProjectV2ItemNode[] = rawNodes.filter(isRecord).map((n) => {
    const statusVal = isRecord(n['statusValue']) ? n['statusValue'] : undefined;
    const verVal = isRecord(n['verificationValue']) ? n['verificationValue'] : undefined;
    const proj = isRecord(n['project']) ? n['project'] : undefined;

    const statusField = proj ? parseFieldOptions(proj['field']) : { options: [] };
    const verField = proj ? parseFieldOptions(proj['verificationField']) : { options: [] };

    return {
      ...(typeof n['id'] === 'string' ? { id: n['id'] } : {}),
      ...(statusVal && typeof statusVal['optionId'] === 'string' ? { statusOptionId: statusVal['optionId'] } : {}),
      ...(verVal && typeof verVal['optionId'] === 'string' ? { verificationOptionId: verVal['optionId'] } : {}),
      ...(proj && typeof proj['id'] === 'string' ? { projectId: proj['id'] } : {}),
      ...(statusField.id === undefined ? {} : { statusFieldId: statusField.id }),
      statusOptions: statusField.options,
      ...(verField.id === undefined ? {} : { verificationFieldId: verField.id }),
      verificationOptions: verField.options,
    };
  });

  return { ...(scopeError === undefined ? {} : { scopeError }), nodes };
};

/** Sends a GitHub GraphQL request and returns parsed JSON response alongside HTTP status. */
export const postProjectGraphQl = async (
  fetchImpl: TrackerFetchLike,
  url: string,
  token: string | undefined,
  timeoutMs: number,
  query: string,
  variables: Record<string, unknown>,
): Promise<{ readonly status: number; readonly parsed: unknown }> => {
  const headers: Record<string, string> = {
    Accept: CONTENT_TYPE.GITHUB_JSON,
    'Content-Type': CONTENT_TYPE.JSON,
    'User-Agent': USER_AGENT,
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;

  const res = await fetchImpl(url, {
    method: HTTP_METHOD.POST, headers, body: JSON.stringify({ query, variables }), signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await res.text();
  const parsed: unknown = text ? JSON.parse(text) : {};
  return { status: res.status, parsed };
};
