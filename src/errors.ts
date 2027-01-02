export class WekError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WekError";
  }
}
