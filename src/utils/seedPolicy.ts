/**
 * Central production seed policy.
 * In production (Vite PROD build or Node NODE_ENV=production / Cloud Run),
 * demo/mock seed data is strictly disabled unless explicitly opted-in.
 */
export function isDemoSeedEnabled(): boolean {
  if (typeof window === 'undefined' && typeof process !== 'undefined' && process.env) {
    const isProd =
      process.env.NODE_ENV === 'production' ||
      Boolean(process.env.K_SERVICE || process.env.RENDER);
    if (isProd) {
      return String(process.env.ENABLE_DEMO_SEED || '').toLowerCase() === 'true';
    }
    return true;
  }

  const metaEnv = (import.meta as any)?.env;
  if (metaEnv?.PROD) {
    return String(metaEnv.VITE_ENABLE_DEMO_SEED || '').toLowerCase() === 'true';
  }
  return true;
}

export function getDefaultSeedList<T>(seedList: T[]): T[] {
  return isDemoSeedEnabled() ? seedList : [];
}
