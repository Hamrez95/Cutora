/** Bound expensive thumbnail reads/FFmpeg work independently of renderer requests. */
export class BoundedTaskQueue {
  private running = 0;
  private waiting: Array<() => void> = [];
  constructor(
    private concurrency = 2,
    private capacity = 128,
  ) {}
  async run<T>(task: () => Promise<T>): Promise<T> {
    if (this.running >= this.concurrency) {
      if (this.waiting.length >= this.capacity) throw new Error('صف پیش‌نمایش پره؛ کمی صبر کن.');
      await new Promise<void>((resolve) => this.waiting.push(resolve));
    } else this.running++;
    try {
      return await task();
    } finally {
      const next = this.waiting.shift();
      if (next) next();
      else this.running--;
    }
  }
}
