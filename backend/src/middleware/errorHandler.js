export function errorHandler(error, _req, res, _next) {
  if (error?.status) {
    return res.status(error.status).json({
      error: { code: error.code, message: error.message }
    });
  }
  console.error('Unhandled error:', error);
  return res.status(500).json({
    error: { code: 'INTERNAL', message: 'Something went wrong' }
  });
}
