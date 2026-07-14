import type { Request, Response, NextFunction } from 'express'
import type { ZodSchema } from 'zod'
import { ValidationError } from '../utils/errors.js'

interface ValidateSchemas {
  query?: ZodSchema
  body?: ZodSchema
  params?: ZodSchema
}

export function validate(schemas: ValidateSchemas) {
  return (req: Request, _res: Response, next: NextFunction) => {
    try {
      if (schemas.query) {
        const result = schemas.query.safeParse(req.query)
        if (!result.success) {
          throw new ValidationError('Invalid query parameters', result.error.issues)
        }
        // Zod validated data replaces raw query — cast for Express types
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ;(req as any).query = result.data
      }
      if (schemas.body) {
        const result = schemas.body.safeParse(req.body)
        if (!result.success) {
          throw new ValidationError('Invalid request body', result.error.issues)
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ;(req as any).body = result.data
      }
      if (schemas.params) {
        const result = schemas.params.safeParse(req.params)
        if (!result.success) {
          throw new ValidationError('Invalid path parameters', result.error.issues)
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ;(req as any).params = result.data
      }
      next()
    } catch (err) {
      next(err)
    }
  }
}
