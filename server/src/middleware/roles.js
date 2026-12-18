const { sendError } = require('../utils/apiResponse');

const allowRoles = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return sendError(res, 'Forbidden: insufficient permissions', 403);
  }
  next();
};

module.exports = { allowRoles };
