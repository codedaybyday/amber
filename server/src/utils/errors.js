/**
 * Base application error with status code and error code.
 */
export class AppError extends Error {
  /**
   * @param {string} message - Human-readable error message
   * @param {number} statusCode - HTTP status code
   * @param {string} code - Machine-readable error code
   */
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR') {
    super(message)
    this.name = 'AppError'
    this.statusCode = statusCode
    this.code = code
  }
}

/** 404 Not Found */
export class NotFoundError extends AppError {
  /**
   * @param {string} message
   * @param {string} code
   */
  constructor(message = 'Resource not found', code = 'NOT_FOUND') {
    super(message, 404, code)
    this.name = 'NotFoundError'
  }
}

/** 400 Bad Request — validation failures */
export class ValidationError extends AppError {
  /**
   * @param {string} message
   * @param {any[]} [details] - Field-level validation details
   */
  constructor(message = 'Validation failed', details = []) {
    super(message, 400, 'VALIDATION_ERROR')
    this.name = 'ValidationError'
    this.details = details
  }
}

/** 401 Unauthorized — reserved for future auth */
export class UnauthorizedError extends AppError {
  /**
   * @param {string} message
   */
  constructor(message = 'Unauthorized') {
    super(message, 401, 'UNAUTHORIZED')
    this.name = 'UnauthorizedError'
  }
}

/** 409 Conflict — e.g. target already exists */
export class ConflictError extends AppError {
  /**
   * @param {string} message
   */
  constructor(message = 'Conflict') {
    super(message, 409, 'CONFLICT')
    this.name = 'ConflictError'
  }
}
