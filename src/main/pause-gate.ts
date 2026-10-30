export class PauseGate {
  private paused = false;
  private readonly waiters = new Set<() => void>();

  get isPaused(): boolean { return this.paused; }

  setPaused(paused: boolean): void {
    if (this.paused === paused) return;
    this.paused = paused;
    if (!paused) {
      for (const wake of [...this.waiters]) wake();
    }
  }

  async wait(signal: AbortSignal): Promise<void> {
    if (signal.aborted) throw new DOMException('کار لغو شد.', 'AbortError');
    while (this.paused) {
      await new Promise<void>((resolve, reject) => {
        const cleanup = () => {
          signal.removeEventListener('abort', onAbort);
          this.waiters.delete(onResume);
        };
        const onResume = () => { cleanup(); resolve(); };
        const onAbort = () => { cleanup(); reject(new DOMException('کار لغو شد.', 'AbortError')); };
        this.waiters.add(onResume);
        signal.addEventListener('abort', onAbort, { once: true });
        if (signal.aborted) onAbort();
        else if (!this.paused) onResume();
      });
      if (signal.aborted) throw new DOMException('کار لغو شد.', 'AbortError');
    }
  }
}
