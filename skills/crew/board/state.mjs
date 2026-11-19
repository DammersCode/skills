export const STALE_MS = 10 * 60 * 1000;

export const isRunning = (t) => t.status === 'progress' && t.tag === 'agent';

// 'offline' | 'stale' | 'working' | 'idle'; a running agent card is never stale
export function boardState({ tasks = [], updated = 0, offline = false, now = Date.now(), staleMs = STALE_MS }) {
  if (offline) return 'offline';
  const age = updated ? now - updated : 0;
  if (!tasks.some(isRunning) && age > staleMs && tasks.some((t) => t.status !== 'done')) return 'stale';
  return tasks.some((t) => t.status === 'progress' || t.status === 'issues') ? 'working' : 'idle';
}
