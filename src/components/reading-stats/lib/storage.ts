import type { Library } from './types';

const KEY = 'reading-stats:library:v1';

// Storage can be full or blocked (private windows); the app works without it.
export function saveLibrary(library: Library): void {
  try { localStorage.setItem(KEY, JSON.stringify(library)); } catch { /* not saved */ }
}

export function loadLibrary(): Library | null {
  try { return JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { return null; }
}

export function clearLibrary(): void {
  try { localStorage.removeItem(KEY); } catch { /* nothing to clear */ }
}
