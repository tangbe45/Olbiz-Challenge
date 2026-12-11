const XXX_PREFIX_PATTERN = /^xxx\s*-\s*/i;

/**
 * Normalizes a raw client name for grouping.
 * - trims whitespace
 * - removes a leading "XXX - " prefix (case-insensitive)
 * - collapses internal whitespace
 */
export function normalizeClientName(rawName: string): string {
  const trimmed = rawName.trim().replace(/\s+/g, ' ');
  const withoutPrefix = trimmed.replace(XXX_PREFIX_PATTERN, '').trim();
  return withoutPrefix;
}

/**
 * Returns a case-insensitive key used to group equivalent client names.
 */
export function clientNameKey(rawName: string): string {
  return normalizeClientName(rawName).toLocaleLowerCase();
}

/**
 * Picks a display name for a client group.
 * Prefers the first non-prefixed, non-empty normalized name; falls back to the
 * normalized form of the first value seen.
 */
export function pickDisplayName(names: string[]): string {
  for (const name of names) {
    const trimmed = name.trim().replace(/\s+/g, ' ');
    if (!trimmed) continue;
    if (!XXX_PREFIX_PATTERN.test(trimmed)) {
      return normalizeClientName(trimmed);
    }
  }
  for (const name of names) {
    const normalized = normalizeClientName(name);
    if (normalized) return normalized;
  }
  return 'Unknown Client';
}

export type NormalizedClient = {
  key: string;
  displayName: string;
};

/**
 * Normalizes a raw name and returns both the grouping key and display name.
 */
export function normalizeClient(rawName: string): NormalizedClient {
  const displayName = normalizeClientName(rawName);
  return {
    key: displayName.toLocaleLowerCase(),
    displayName,
  };
}
