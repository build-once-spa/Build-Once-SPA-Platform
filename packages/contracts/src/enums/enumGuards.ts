/** Overloaded parser function returned by `createEnumParser`. */
export interface EnumParser<TValue extends string> {
  (value: unknown): TValue | undefined;
  (value: unknown, fallback: TValue): TValue;
}

/** Freezes and returns the unique runtime values of a closed-world string enum object. */
export const freezeEnumValues = <V extends string>(
  enumObj: Readonly<Record<string, V>>,
): readonly V[] => {
  return Object.freeze([...new Set(Object.values(enumObj))]);
};

/** Creates a 1-line runtime type guard validating whether an unknown value belongs to a closed-world string enum. */
export const createEnumGuard = <V extends string>(
  enumObj: Readonly<Record<string, V>>,
): ((value: unknown) => value is V) => {
  const validValues: ReadonlySet<string> = new Set(freezeEnumValues(enumObj));
  return (value: unknown): value is V =>
    typeof value === 'string' && validValues.has(value);
};

/** Creates a 1-line runtime parser for a closed-world string enum with optional fallback value. */
export const createEnumParser = <V extends string>(
  enumObj: Readonly<Record<string, V>>,
): EnumParser<V> => {
  const isMember = createEnumGuard(enumObj);
  function parseEnum(value: unknown): V | undefined;
  function parseEnum(value: unknown, fallback: V): V;
  function parseEnum(value: unknown, fallback?: V): V | undefined {
    return isMember(value) ? value : fallback;
  }
  return parseEnum;
};
