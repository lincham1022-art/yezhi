/** 資料變動通知（hooks 用來自動重新整理）。負責人：Claude Code */
type Listener = () => void;
const listeners = new Set<Listener>();

export function subscribe(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function emitChange(): void {
  for (const fn of [...listeners]) fn();
}
