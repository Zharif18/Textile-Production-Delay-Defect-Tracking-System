const multer = require('multer');
const env = require('../config/env');

const errorHandler = (err, _req, res, _next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        success: false,
        message: `File too large. Maximum allowed size is ${Math.round(env.maxFileSizeBytes / (1024 * 1024))} MB`,
      });
    }
    return res.status(400).json({
      success: false,
      message: err.message,
    });
  }

  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'field';
    return res.status(409).json({
      success: false,
      message: `Duplicate value for ${field}`,
      errors: [{ field, message: `${field} already exists` }],
    });
  }

  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors,
    });
  }

  if (err.name === 'CastError') {
    return res.status(400).json({
      success: false,
      message: `Invalid identifier for ${err.path}`,
    });
  }

  const statusCode = err.statusCode || 500;
  const response = {
    success: false,
    message: statusCode >= 500 && env.nodeEnv === 'production'
      ? 'Internal server error'
      : err.message || 'Internal server error',
  };

  if (err.errors) {
    response.errors = err.errors;
  }

  if (env.nodeEnv !== 'production' && statusCode >= 500) {
    console.error(err);
  }

  return res.status(statusCode).json(response);
};

module.exports = { errorHandler };
