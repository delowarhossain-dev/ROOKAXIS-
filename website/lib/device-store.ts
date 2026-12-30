// The home page can read a study checkmark without loading the chess engine.
export const deskKey = (key: string) => "rookaxis.desk." + key;

export function readStore<T>(key: string, otherwise: T): T {
  try {
    const json = localStorage.getItem(deskKey(key));
    if (json !== null) return JSON.parse(json) as T;
  } catch {}
  return otherwise;
}

export function writeStore(key: string, value: unknown): boolean {
  try {
    if (value === null) localStorage.removeItem(deskKey(key));
    else localStorage.setItem(deskKey(key), JSON.stringify(value));
    return true;
  } catch { return false; }
}
