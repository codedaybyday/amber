import { ValidationError } from '../utils/errors.js'

/**
 * Creates Express middleware that validates request data against a Zod schema.
 *
 * Usage:
 *   router.get('/path', validate({ query: myQuerySchema }), handler)
 *   router.post('/path', validate({ body: myBodySchema }), handler)
 *
 * @param {object} schemas - { query?, body?, params? } — Zod schemas for each part
 * @returns {Function} Express middleware
 */
export function validate(schemas) {
  return (req, _res, next) => {
    try {
      if (schemas.query) {
        const result = schemas.query.safeParse(req.query)
        if (!result.success) {
          throw new ValidationError('Invalid query parameters', result.error.issues)
        }
        req.query = result.data
      }

      if (schemas.body) {
        const result = schemas.body.safeParse(req.body)
        if (!result.success) {
          throw new ValidationError('Invalid request body', result.error.issues)
        }
        req.body = result.data
      }

      if (schemas.params) {
        const result = schemas.params.safeParse(req.params)
        if (!result.success) {
          throw new ValidationError('Invalid path parameters', result.error.issues)
        }
        req.params = result.data
      }

      next()
    } catch (err) {
      next(err)
    }
  }
}
