export function sendSuccess(res, { statusCode = 200, message = 'OK', data = null } = {}) {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
    meta: {
      timestamp: new Date().toISOString()
    }
  });
}

export function sendError(
  res,
  { statusCode = 500, code = 'INTERNAL_ERROR', message = 'Internal server error', details = null } = {}
) {
  const errorPayload = {
    code,
    message
  };

  if (details !== null && details !== undefined) {
    errorPayload.details = details;
  }

  return res.status(statusCode).json({
    success: false,
    error: errorPayload,
    meta: {
      timestamp: new Date().toISOString()
    }
  });
}
