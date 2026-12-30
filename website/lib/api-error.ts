/** Both the account API and the legacy companion can return nested error objects. */
export function apiError(value: unknown, fallback: string): string {
  if (typeof value === 'string') return value.trim() || fallback;
  if (Array.isArray(value)) return value.map(item => apiError(item, '')).filter(Boolean).join(' · ') || fallback;
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    for (const key of ['error', 'message', 'detail']) {
      if (key in record) {
        const message = apiError(record[key], '');
        if (message) return message;
      }
    }
  }
  return fallback;
}
