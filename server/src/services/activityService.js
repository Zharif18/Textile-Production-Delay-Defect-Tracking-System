const { ActivityLog } = require('../models/ActivityLog');

const logActivity = async ({ actorId, action, entityType, entityId, orderId = null, message }) => {
  try {
    await ActivityLog.create({
      actorId,
      action,
      entityType,
      entityId,
      orderId,
      message,
    });
  } catch (err) {
    // Activity logging should not break core business transactions
    console.error('ActivityLog error:', err.message);
  }
};

module.exports = { logActivity };
