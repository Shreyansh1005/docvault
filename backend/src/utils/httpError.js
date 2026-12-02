// An Error that carries an HTTP status, so the central error handler knows what to send back.
export class HttpError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code; // optional machine-readable code the app can react to, e.g. 'EMAIL_NOT_VERIFIED'
  }
}