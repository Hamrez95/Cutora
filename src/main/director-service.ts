import { checkDirector, cancelDirectorCheck } from './codex-session';
import { DirectorBoundary } from './director-security';

// Main-process only. No IPC exposes these methods. A future verified provider
// adapter and explicit main-process consent must precede any grant. There is
// currently no live adapter, server tool handler or turn dispatch.
export class DirectorService {
  private boundary: DirectorBoundary;
  private epoch = 0;
  constructor(boundary = new DirectorBoundary()) { this.boundary = boundary; }
  checkOffline(parent: string) { return checkDirector(parent); }
  bindVerifiedProviderProof(proof: Parameters<DirectorBoundary['bindVerifiedProviderProof']>[0]) {
    this.epoch++;
    this.boundary.bindVerifiedProviderProof(proof);
  }
  async grantSelected(context: Parameters<DirectorBoundary['grant']>[0], scope: Parameters<DirectorBoundary['grant']>[1],
    confirm: (selection: { context: typeof context; scope: typeof scope }) => Promise<boolean>) {
    // Only a trusted main-process prompt can supply the confirmation callback.
    const selection = structuredClone({ context, scope });
    const epoch = this.epoch;
    if (await confirm(structuredClone(selection)) !== true || epoch !== this.epoch)
      throw Error('Director operation not authorized');
    return this.boundary.grant(selection.context, selection.scope);
  }
  describeSelected(...args: Parameters<DirectorBoundary['describe']>) {
    return this.boundary.describe(...args);
  }
  revoke() {
    this.epoch++;
    this.boundary.revoke();
    return cancelDirectorCheck();
  }
}
export const directorService = new DirectorService();
