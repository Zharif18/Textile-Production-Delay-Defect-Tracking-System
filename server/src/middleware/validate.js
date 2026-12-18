const { sendError } = require('../utils/apiResponse');

const validate = (schema, source = 'body') => (req, res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) {
    const errors = result.error.issues.map((issue) => ({
      field: issue.path.join('.') || source,
      message: issue.message,
    }));
    return sendError(res, 'Validation failed', 400, errors);
  }
  req[source] = result.data;
  next();
};

module.exports = { validate };
