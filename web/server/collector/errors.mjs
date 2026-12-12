// Only use fixed, user-facing messages here. Playwright errors can contain signed URLs.
export class CollectorError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}
