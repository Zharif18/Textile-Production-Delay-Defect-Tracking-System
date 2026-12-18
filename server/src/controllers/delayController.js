const { DelayEvent } = require('../models/DelayEvent');
const { ProductionOrder } = require('../models/ProductionOrder');
const { ProductionStage } = require('../models/ProductionStage');
const { recalculateOrderStatus } = require('../services/delayService');
const { logActivity } = require('../services/activityService');
const { sendSuccess, sendError, asyncHandler } = require('../utils/apiResponse');

const createDelayEvent = asyncHandler(async (req, res) => {
  const order = await ProductionOrder.findById(req.params.id);
  if (!order) {
    return sendError(res, 'Production order not found', 404);
  }

  let stage = null;
  if (req.body.stageId) {
    stage = await ProductionStage.findOne({
      _id: req.body.stageId,
      orderId: order._id,
    });
    if (!stage) {
      return sendError(res, 'Stage not found for this production order', 404);
    }
    stage.downtimeMinutes += req.body.lostMinutes;
    await stage.save();
  }

  const delayEvent = await DelayEvent.create({
    ...req.body,
    orderId: order._id,
    stageId: stage ? stage._id : null,
    reportedBy: req.user._id,
  });

  const recalc = await recalculateOrderStatus(order._id);

  await logActivity({
    actorId: req.user._id,
    action: 'delay_recorded',
    entityType: 'delay',
    entityId: delayEvent._id,
    orderId: order._id,
    message: `Recorded ${delayEvent.lostMinutes} min delay (${delayEvent.reason.replace(/_/g, ' ')}) on ${order.orderCode}`,
  });

  return sendSuccess(
    res,
    {
      delayEvent,
      orderStatus: recalc?.order?.status,
      riskReason: recalc?.order?.riskReason,
    },
    'Delay event recorded',
    201
  );
});

const listOrderDelays = asyncHandler(async (req, res) => {
  const delays = await DelayEvent.find({ orderId: req.params.id })
    .populate('stageId', 'stageName')
    .populate('reportedBy', 'name role')
    .sort({ createdAt: -1 });

  return sendSuccess(res, { delays });
});

module.exports = {
  createDelayEvent,
  listOrderDelays,
};
