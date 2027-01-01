/** Creates a runtime type guard validating whether an unknown value belongs to a closed-world string enum. */
export const createEnumGuard = <V extends string>(
  enumObj: Readonly<Record<string, V>>,
): ((value: unknown) => value is V) => {
  const validValues: ReadonlySet<string> = new Set(Object.values(enumObj));
  return (value: unknown): value is V =>
    typeof value === 'string' && validValues.has(value);
};
