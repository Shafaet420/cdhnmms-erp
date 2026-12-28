/**
 * Central production seed policy.
 * Demo/mock seed data is permanently disabled across all environments so
 * real production data can never be overwritten or polluted by seed records.
 */
export function isDemoSeedEnabled(): boolean {
  return false;
}

export function getDefaultSeedList<T>(_seedList: T[]): T[] {
  return [];
}
