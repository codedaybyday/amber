/**
 * Wraps an async route handler to catch errors and forward them to the
 * global error handler via next().
 *
 * Eliminates the need for try-catch in every route.
 *
 * @param {Function} fn - Async route handler (req, res, next)
 * @returns {Function} Express middleware
 */
export function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next)
}
