// 404: no route matched the request
export function notFound(req, res) {
  res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.originalUrl}` });
}

// Central error handler: every error thrown in a route ends up here
// (Express knows it's an error handler because it takes 4 arguments)
export function errorHandler(err, req, res, next) {
  // A duplicate value on a unique field (e.g. an email that already exists)
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || 'value';
    return res.status(409).json({ success: false, message: `This ${field} is already registered` });
  }
  // A malformed id in the URL, e.g. /api/documents/abc
  if (err.name === 'CastError') {
    return res.status(404).json({ success: false, message: 'Not found' });
  }
  // Body wasn't valid JSON
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ success: false, message: 'Request body is not valid JSON' });
  }
  // Mongoose schema validation failed
  if (err.name === 'ValidationError') {
    const message = Object.values(err.errors)[0]?.message || 'Invalid data';
    return res.status(400).json({ success: false, message });
  }

  const status = err.status || 500;
  if (status === 500) console.error('💥', err);
  res.status(status).json({
    success: false,
    message: status === 500 ? 'Something went wrong' : err.message,
    ...(err.code && typeof err.code === 'string' ? { code: err.code } : {}),
  });
}