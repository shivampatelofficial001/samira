export interface ProviderHealthTracker {
  isHealthy: (provider: string, now?: number) => boolean;
  recordFailure: (provider: string, now?: number) => void;
  recordSuccess: (provider: string) => void;
}

export function createProviderHealthTracker(
  failureThreshold = 3,
  cooldownMs = 60_000
): ProviderHealthTracker {
  const state = new Map<string, { failures: number; openUntil: number }>();

  return {
    isHealthy(provider: string, now = Date.now()): boolean {
      const entry = state.get(provider);
      if (!entry) return true;
      if (entry.failures < failureThreshold) return true;
      return now >= entry.openUntil;
    },
    recordFailure(provider: string, now = Date.now()): void {
      const prev = state.get(provider) ?? { failures: 0, openUntil: 0 };
      const failures = prev.failures + 1;
      const openUntil = failures >= failureThreshold ? now + cooldownMs : 0;
      state.set(provider, { failures, openUntil });
    },
    recordSuccess(provider: string): void {
      state.delete(provider);
    },
  };
}

export const globalProviderHealth = createProviderHealthTracker();
