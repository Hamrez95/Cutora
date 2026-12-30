import { checkDirector } from './codex-session';
import { DirectorBoundary } from './director-security';

// Main-process only. No IPC exposes these methods. A future verified provider
// adapter and explicit main-process consent must precede any grant. There is
// currently no live adapter, server tool handler or turn dispatch.
export class DirectorService {
  private boundary: DirectorBoundary;
  constructor(boundary = new DirectorBoundary()) { this.boundary = boundary; }
  checkOffline(parent: string) { return checkDirector(parent); }
  bindVerifiedProviderProof(proof: Parameters<DirectorBoundary['bindVerifiedProviderProof']>[0]) {
    this.boundary.bindVerifiedProviderProof(proof);
  }
  grantSelected(context: Parameters<DirectorBoundary['grant']>[0], scope: Parameters<DirectorBoundary['grant']>[1]) {
    return this.boundary.grant(context, scope);
  }
  describeSelected(...args: Parameters<DirectorBoundary['describe']>) {
    return this.boundary.describe(...args);
  }
  revoke() { this.boundary.revoke(); }
}
export const directorService = new DirectorService();
