import type { Request, Response, NextFunction } from 'express'
import { ZodError } from 'zod'
import { AppError, ValidationError } from '../utils/errors.js'

export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
) {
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

  if (err instanceof AppError) {
    const body: { error: { code: string; message: string; details?: unknown[] } } = {
      error: { code: err.code, message: err.message },
    }
    if (err instanceof ValidationError && err.details.length > 0) {
      body.error.details = err.details
    }
    return res.status(err.statusCode).json(body)
  }

  console.error('[Unhandled Error]', err)
  const isProduction = process.env.NODE_ENV === 'production'

  res.status(500).json({
    error: {
      code: 'INTERNAL_ERROR',
      message: isProduction ? 'Internal server error' : err.message,
      ...(isProduction ? {} : { stack: err.stack }),
    },
  })
}
