export class AppError extends Error {
  /**
   * @param {number} status  HTTP status code
   * @param {string} code    machine-readable error code
   * @param {string} message human-readable explanation
   */
  constructor(status, code, message) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
  }
}

export const badRequest = (message, code = 'BAD_REQUEST') =>
  new AppError(400, code, message);
export const unauthorized = (message, code = 'UNAUTHORIZED') =>
  new AppError(401, code, message);
export const forbidden = (message, code = 'FORBIDDEN') =>
  new AppError(403, code, message);
export const notFound = (message, code = 'NOT_FOUND') =>
  new AppError(404, code, message);
export const conflict = (message, code = 'CONFLICT') =>
  new AppError(409, code, message);
