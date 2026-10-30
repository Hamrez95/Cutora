import { randomUUID } from 'node:crypto';
import { Worker } from 'node:worker_threads';
import type { CatalogRequest, CatalogResponse } from '../shared/contracts';

export class CatalogWorkerClient {
  private readonly worker: Worker;
  private isClosed = false;
  private workerExited = false;
  private readonly pending = new Map<
    string,
    { resolve: (value: unknown) => void; reject: (error: Error) => void; command: string }
  >();

  constructor(workerPath: string, dbPath: string, libraryId: string) {
    this.worker = new Worker(workerPath, { workerData: { dbPath, libraryId } });
    this.worker.on('message', (response: CatalogResponse) => {
      const pending = this.pending.get(response.id);
      if (!pending) return;
      this.pending.delete(response.id);
      if (response.ok) pending.resolve(response.result);
      else pending.reject(new Error(`${pending.command}: ${response.error ?? 'پاسخی از پایگاه داده دریافت نشد.'}`));
    });
    this.worker.on('error', (error) => this.rejectAll(error));
    this.worker.on('exit', (code) => {
      this.workerExited = true;
      if (code !== 0 || this.pending.size > 0) this.rejectAll(new Error(`Catalog worker exited with code ${code}`));
    });
  }

  snapshot(): Promise<{ assets: number; occurrences: number }> {
    return this.request<{ assets: number; occurrences: number }>('snapshot');
  }

  request<T>(command: CatalogRequest['command'] | string, payload?: Record<string, unknown>): Promise<T> {
    if (this.isClosed) return Promise.reject(new Error('Catalog worker closed.'));
    const id = randomUUID();
    const request = { id, command, payload } as CatalogRequest;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve: resolve as (value: unknown) => void, reject, command });
      try {
        this.worker.postMessage(request);
      } catch (error) {
        this.pending.delete(id);
        reject(error instanceof Error ? error : new Error('ارسال درخواست به worker انجام نشد.'));
      }
    });
  }

  async close(): Promise<void> {
    if (this.isClosed) return;
    this.isClosed = true;
    if (this.workerExited) return;
    const id = randomUUID();
    const shutdown = new Promise<void>((resolve, reject) => {
      this.pending.set(id, { resolve: () => resolve(), reject, command: 'shutdown' });
      try {
        this.worker.postMessage({ id, command: 'shutdown' } satisfies CatalogRequest);
      } catch (error) {
        this.pending.delete(id);
        reject(error instanceof Error ? error : new Error('Catalog worker shutdown failed.'));
      }
    });
    await shutdown;
    await this.worker.terminate();
    this.rejectAll(new Error('Catalog worker closed.'));
  }

  private rejectAll(error: Error): void {
    for (const pending of this.pending.values()) pending.reject(error);
    this.pending.clear();
  }
}
