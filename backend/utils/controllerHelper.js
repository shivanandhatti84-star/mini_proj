function handleControllerError(res, error, context) {
  const statusCode = error.statusCode || 500;
  if (statusCode >= 500) {
    console.error(`${context}:`, error);
  }
  return res.status(statusCode).json({
    success: false,
    message: error.message
  });
}

module.exports = { handleControllerError };
