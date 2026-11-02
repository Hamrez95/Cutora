import type { LibraryThumbnail } from '../../shared/contracts';

/** Share pending/successful previews; transient failures must never poison the session. */
export class ThumbnailRequestCache {
  private entries = new Map<string, Promise<LibraryThumbnail>>();
  constructor(private capacity = 128) {}

  load(key: string, fetch: () => Promise<LibraryThumbnail>): Promise<LibraryThumbnail> {
    const existing = this.entries.get(key);
    if (existing) return existing;
    const task = Promise.resolve()
      .then(fetch)
      .then(
        (result) => {
          if (!result.dataUrl && this.entries.get(key) === task) this.entries.delete(key);
          return result;
        },
        (error) => {
          if (this.entries.get(key) === task) this.entries.delete(key);
          throw error;
        },
      );
    this.entries.set(key, task);
    if (this.entries.size > this.capacity) this.entries.delete(this.entries.keys().next().value!);
    return task;
  }

  invalidate(key: string): void {
    this.entries.delete(key);
  }
}
