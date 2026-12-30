// The renderer receives a playback token, never a reusable grant to export.
export class ReelApproval {
  private used = false;
  constructor(
    private readonly id: unknown,
    private readonly index: unknown,
    private readonly style: unknown,
    readonly version: string,
    readonly destination: string,
    readonly previewHash: string,
  ) {}

  take(id: unknown, index: unknown, style: unknown, hash: unknown) {
    if (this.used || id !== this.id || index !== this.index || style !== this.style ||
        (style === undefined ? hash !== undefined : hash !== this.previewHash))
      throw Error('مجوز این نسخه معتبر نیست. پیش‌نمایش را دوباره باز کن.');
    this.used = true;
  }

  cancel() { this.used = false; }
}
