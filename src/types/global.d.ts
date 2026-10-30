import type { CutoraApi } from '../shared/contracts';

declare global {
  interface Window {
    cutora: CutoraApi;
  }
}

export {};
