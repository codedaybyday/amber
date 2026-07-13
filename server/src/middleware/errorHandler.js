import { ZodError } from 'zod'
import { AppError, ValidationError } from '../utils/errors.js'

/**
 * Global error handler (Express 4-argument middleware).
 *
 * All errors thrown in routes or previous middleware land here.
 * Produces a consistent JSON error response.
 *
 * @param {Error} err
 * @param {import('express').Request} _req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} _next
 */
export function errorHandler(err, _req, res, _next) {
  // Zod validation errors from the validate middleware
  if (err instanceof ZodError) {
    const validationErr = new ValidationError('Validation failed', err.issues)
    return res.status(validationErr.statusCode).json({
      error: {
        code: validationErr.code,
        message: validationErr.message,
        details: validationErr.details,
      },
    })
  }

  // Known application errors
  if (err instanceof AppError) {
    const body = {
      error: {
        code: err.code,
        message: err.message,
      },
    }
    if (err instanceof ValidationError && err.details.length > 0) {
      body.error.details = err.details
    }
    return res.status(err.statusCode).json(body)
  }

  // Unknown / unexpected errors
  console.error('[Unhandled Error]', err)

  const isProduction = process.env.NODE_ENV === 'production'

  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: isProduction ? 'Internal server error' : String(err.message),
      ...(isProduction ? {} : { stack: err.stack }),
    },
  })
}
