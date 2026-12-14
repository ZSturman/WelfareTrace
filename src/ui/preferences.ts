/** Browser-local preferences set on the Settings page and applied to new imports. */
export const LS_OBSERVER = 'welfaretrace.defaultObserver';
export const LS_THRESHOLD = 'welfaretrace.defaultLowConf';

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function defaultObserver(): string {
  return read(LS_OBSERVER) ?? '';
}

export function defaultLowConfidenceThreshold(fallback = 0.6): number {
  const value = Number(read(LS_THRESHOLD));
  return Number.isFinite(value) && value > 0 && value <= 1 ? value : fallback;
}
