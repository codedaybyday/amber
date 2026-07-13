import { NotFoundError } from '../utils/errors.js'

/**
 * Catch-all middleware for unmatched routes.
 * Must be registered AFTER all route handlers.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} _res
 * @param {import('express').NextFunction} next
 */
export function notFound(req, _res, next) {
  next(new NotFoundError(`Route not found: ${req.method} ${req.originalUrl}`))
}
