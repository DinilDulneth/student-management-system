export function buildSetClause(
  values: Record<string, unknown>,
  allowed: readonly string[]
): { clause: string; params: unknown[] } {
  const entries = Object.entries(values).filter(
    ([key, value]) => allowed.includes(key) && value !== undefined
  );

  return {
    clause: entries.map(([key], index) => `${key} = $${index + 1}`).join(', '),
    params: entries.map(([, value]) => value)
  };
}
