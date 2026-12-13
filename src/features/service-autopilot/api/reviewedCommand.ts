// Retains a retry key across uncertain network outcomes. A changed reviewed payload always gets a new key.
export class ReviewedCommandSession {
  private prior: { payload: string; key: string } | null = null;
  private submitting = false;
  begin(): boolean { if (this.submitting) return false; this.submitting = true; return true; }
  finish(): void { this.submitting = false; }
  keyFor(value: unknown): string {
    const payload = JSON.stringify(value);
    if (this.prior?.payload !== payload) this.prior = { payload, key: crypto.randomUUID() };
    return this.prior!.key;
  }
}
