/** Parsed SARIF 2.1.0 rule descriptor. */
export interface SarifRuleDescriptor {
  readonly id?: string;
  readonly shortDescription?: { readonly text?: string };
  readonly helpUri?: string;
}

/** Parsed SARIF 2.1.0 result record. */
export interface SarifResultRecord {
  readonly ruleId?: string;
  readonly level?: string;
  readonly message?: { readonly text?: string };
  readonly locations?: readonly {
    readonly physicalLocation?: {
      readonly artifactLocation?: { readonly uri?: string };
      readonly region?: { readonly startLine?: number };
    };
  }[];
}

/** Parsed SARIF 2.1.0 run record. */
export interface SarifRunRecord {
  readonly tool?: {
    readonly driver?: {
      readonly name?: string;
      readonly rules?: readonly SarifRuleDescriptor[];
    };
  };
  readonly results?: readonly SarifResultRecord[];
}

const isRecord = (value: unknown): value is Record<string, unknown> => {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
};

const strOrUndef = (value: unknown): string | undefined => {
  return typeof value === 'string' ? value : undefined;
};

const parseSarifRules = (rawRules: unknown): readonly SarifRuleDescriptor[] => {
  if (!Array.isArray(rawRules)) return [];
  return rawRules.filter(isRecord).map((r) => {
    const id = strOrUndef(r['id']);
    const helpUri = strOrUndef(r['helpUri']);
    const descText = isRecord(r['shortDescription']) ? strOrUndef(r['shortDescription']['text']) : undefined;
    const shortDescription = isRecord(r['shortDescription'])
      ? (descText === undefined ? {} : { text: descText })
      : undefined;
    return {
      ...(id === undefined ? {} : { id }),
      ...(shortDescription === undefined ? {} : { shortDescription }),
      ...(helpUri === undefined ? {} : { helpUri }),
    };
  });
};

const parseSarifLocations = (rawLocs: unknown): SarifResultRecord['locations'] => {
  if (!Array.isArray(rawLocs)) return undefined;
  return rawLocs.filter(isRecord).map((loc) => {
    const phys = isRecord(loc['physicalLocation']) ? loc['physicalLocation'] : undefined;
    if (!phys) return {};

    const art = isRecord(phys['artifactLocation']) ? phys['artifactLocation'] : undefined;
    const reg = isRecord(phys['region']) ? phys['region'] : undefined;
    const uri = art ? strOrUndef(art['uri']) : undefined;
    const startLine = reg && typeof reg['startLine'] === 'number' ? reg['startLine'] : undefined;

    return {
      physicalLocation: {
        ...(art ? { artifactLocation: uri === undefined ? {} : { uri } } : {}),
        ...(reg ? { region: startLine === undefined ? {} : { startLine } } : {}),
      },
    };
  });
};

const parseSarifResults = (rawResults: unknown): readonly SarifResultRecord[] => {
  if (!Array.isArray(rawResults)) return [];
  return rawResults.filter(isRecord).map((res) => {
    const ruleId = strOrUndef(res['ruleId']);
    const level = strOrUndef(res['level']);
    const msgText = isRecord(res['message']) ? strOrUndef(res['message']['text']) : undefined;
    const message = isRecord(res['message']) ? (msgText === undefined ? {} : { text: msgText }) : undefined;
    const locations = parseSarifLocations(res['locations']);
    return {
      ...(ruleId === undefined ? {} : { ruleId }),
      ...(level === undefined ? {} : { level }),
      ...(message === undefined ? {} : { message }),
      ...(locations === undefined ? {} : { locations }),
    };
  });
};

/** Validates and normalizes an untrusted SARIF 2.1.0 JSON value into typed run records. */
export const parseSarifRuns = (raw: unknown): readonly SarifRunRecord[] => {
  if (!isRecord(raw) || !Array.isArray(raw['runs'])) {
    throw new Error('Invalid SARIF 2.1.0 payload: expected an object with a "runs" array.');
  }

  return raw['runs'].filter(isRecord).map((run) => {
    const tool = isRecord(run['tool']) ? run['tool'] : undefined;
    const driver = tool && isRecord(tool['driver']) ? tool['driver'] : undefined;
    const driverName = driver ? strOrUndef(driver['name']) : undefined;

    return {
      ...(driver
        ? {
            tool: {
              driver: {
                ...(driverName === undefined ? {} : { name: driverName }),
                rules: parseSarifRules(driver['rules']),
              },
            },
          }
        : {}),
      results: parseSarifResults(run['results']),
    };
  });
};
