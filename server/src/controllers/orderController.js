const { ProductionOrder } = require('../models/ProductionOrder');
const { ProductionStage, DEFAULT_STAGES } = require('../models/ProductionStage');
const { ProductionLog } = require('../models/ProductionLog');
const { Defect } = require('../models/Defect');
const { DelayEvent } = require('../models/DelayEvent');
const { ActivityLog } = require('../models/ActivityLog');
const {
  computeOrderCompletionPct,
  computeStageCompletionPct,
  recalculateOrderStatus,
} = require('../services/delayService');
const { logActivity } = require('../services/activityService');
const { sendSuccess, sendError, asyncHandler } = require('../utils/apiResponse');

const buildDefaultStages = (order) => {
  const startMs = new Date(order.plannedStartDate).getTime();
  const endMs = new Date(order.dueDate).getTime();
  const totalSpan = Math.max(endMs - startMs, DEFAULT_STAGES.length * 24 * 60 * 60 * 1000);
  const sliceMs = totalSpan / DEFAULT_STAGES.length;

  return DEFAULT_STAGES.map((stageName, idx) => ({
    orderId: order._id,
    stageName,
    sequence: idx + 1,
    plannedStart: new Date(startMs + idx * sliceMs),
    plannedEnd: new Date(startMs + (idx + 1) * sliceMs),
    targetQty: order.quantity,
    line: order.productionLine || 'Line A',
  }));
};

const listOrders = asyncHandler(async (req, res) => {
  const {
    status,
    priority,
    customer,
    search,
    stage,
    from,
    to,
    page = 1,
    limit = 20,
  } = req.query;

  const query = {};
  if (status) query.status = status;
  if (priority) query.priority = priority;
  if (customer) query.customerName = new RegExp(customer, 'i');
  if (search) {
    const regex = new RegExp(search, 'i');
    query.$or = [
      { orderCode: regex },
      { customerName: regex },
      { productName: regex },
      { material: regex },
    ];
  }
  if (from || to) {
    query.dueDate = {};
    if (from) query.dueDate.$gte = new Date(from);
    if (to) query.dueDate.$lte = new Date(to);
  }

  if (stage) {
    const matchingStages = await ProductionStage.find({
      stageName: new RegExp(stage, 'i'),
      status: { $in: ['in_progress', 'blocked'] },
    }).select('orderId');
    const orderIds = matchingStages.map((s) => s.orderId);
    query._id = { $in: orderIds };
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  const [orders, total] = await Promise.all([
    ProductionOrder.find(query)
      .populate('createdBy', 'name role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum),
    ProductionOrder.countDocuments(query),
  ]);

  const orderIds = orders.map((o) => o._id);
  const stages = await ProductionStage.find({ orderId: { $in: orderIds } }).sort({ sequence: 1 });
  const stagesByOrder = new Map();
  for (const st of stages) {
    const key = String(st.orderId);
    if (!stagesByOrder.has(key)) stagesByOrder.set(key, []);
    stagesByOrder.get(key).push(st);
  }

  const enriched = orders.map((order) => {
    const orderStages = stagesByOrder.get(String(order._id)) || [];
    const currentStage =
      orderStages.find((s) => s.status === 'blocked') ||
      orderStages.find((s) => s.status === 'in_progress') ||
      orderStages.find((s) => s.status === 'not_started') ||
      orderStages[orderStages.length - 1] ||
      null;

    return {
      ...order.toObject(),
      completionPct: computeOrderCompletionPct(orderStages),
      currentStage: currentStage ? currentStage.stageName : null,
      stageCount: orderStages.length,
    };
  });

  return sendSuccess(res, {
    orders: enriched,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      pages: Math.ceil(total / limitNum),
    },
  });
});

const createOrder = asyncHandler(async (req, res) => {
  const { stages: customStages, ...orderData } = req.body;

  const existing = await ProductionOrder.findOne({
    orderCode: orderData.orderCode.toUpperCase(),
  });
  if (existing) {
    return sendError(res, 'Order code already exists', 409, [
      { field: 'orderCode', message: 'Duplicate order code' },
    ]);
  }

  const order = await ProductionOrder.create({
    ...orderData,
    orderCode: orderData.orderCode.toUpperCase(),
    createdBy: req.user._id,
  });

  const stageDocs =
    Array.isArray(customStages) && customStages.length > 0
      ? customStages.map((s) => ({
          ...s,
          orderId: order._id,
          targetQty: s.targetQty || order.quantity,
          line: s.line || order.productionLine || 'Line A',
        }))
      : buildDefaultStages(order);

  const createdStages = await ProductionStage.insertMany(stageDocs);

  await logActivity({
    actorId: req.user._id,
    action: 'order_created',
    entityType: 'order',
    entityId: order._id,
    orderId: order._id,
    message: `Created order ${order.orderCode} (${order.quantity} ${order.unit} of ${order.productName})`,
  });

  return sendSuccess(
    res,
    { order, stages: createdStages },
    'Production order created',
    201
  );
});

const getOrderById = asyncHandler(async (req, res) => {
  const order = await ProductionOrder.findById(req.params.id).populate('createdBy', 'name email role');
  if (!order) {
    return sendError(res, 'Production order not found', 404);
  }

  const [stages, logs, defects, delays, activities] = await Promise.all([
    ProductionStage.find({ orderId: order._id }).sort({ sequence: 1 }),
    ProductionLog.find({ orderId: order._id })
      .populate('userId', 'name role')
      .populate('stageId', 'stageName')
      .sort({ date: -1 })
      .limit(50),
    Defect.find({ orderId: order._id })
      .populate('detectedBy', 'name role')
      .populate('stageId', 'stageName')
      .sort({ createdAt: -1 }),
    DelayEvent.find({ orderId: order._id })
      .populate('reportedBy', 'name role')
      .populate('stageId', 'stageName')
      .sort({ createdAt: -1 }),
    ActivityLog.find({ orderId: order._id })
      .populate('actorId', 'name role')
      .sort({ createdAt: -1 })
      .limit(30),
  ]);

  const stagesWithPct = stages.map((s) => ({
    ...s.toObject(),
    completionPct: computeStageCompletionPct(s),
  }));

  return sendSuccess(res, {
    order: {
      ...order.toObject(),
      completionPct: computeOrderCompletionPct(stages),
    },
    stages: stagesWithPct,
    logs,
    defects,
    delays,
    activities,
  });
});

const updateOrder = asyncHandler(async (req, res) => {
  const order = await ProductionOrder.findById(req.params.id);
  if (!order) {
    return sendError(res, 'Production order not found', 404);
  }

  Object.assign(order, req.body);
  if (req.body.status === 'completed' && !order.actualCompletionDate) {
    order.actualCompletionDate = new Date();
  }
  await order.save();

  await recalculateOrderStatus(order._id);
  const updated = await ProductionOrder.findById(order._id);

  await logActivity({
    actorId: req.user._id,
    action: 'order_updated',
    entityType: 'order',
    entityId: order._id,
    orderId: order._id,
    message: `Updated order ${order.orderCode}`,
  });

  return sendSuccess(res, { order: updated }, 'Production order updated');
});

const deleteOrder = asyncHandler(async (req, res) => {
  const order = await ProductionOrder.findById(req.params.id);
  if (!order) {
    return sendError(res, 'Production order not found', 404);
  }

  order.status = 'cancelled';
  order.manualStatusOverride = true;
  order.overrideReason = 'Cancelled by authorized user';
  await order.save();

  await logActivity({
    actorId: req.user._id,
    action: 'order_cancelled',
    entityType: 'order',
    entityId: order._id,
    orderId: order._id,
    message: `Cancelled order ${order.orderCode}`,
  });

  return sendSuccess(res, { order }, 'Production order cancelled');
});

const addStage = asyncHandler(async (req, res) => {
  const order = await ProductionOrder.findById(req.params.id);
  if (!order) {
    return sendError(res, 'Production order not found', 404);
  }

  const stage = await ProductionStage.create({
    ...req.body,
    orderId: order._id,
    line: req.body.line || order.productionLine || 'Line A',
  });

  await recalculateOrderStatus(order._id);

  return sendSuccess(res, { stage }, 'Production stage added', 201);
});

const recordStageProgress = asyncHandler(async (req, res) => {
  const stage = await ProductionStage.findById(req.params.stageId);
  if (!stage) {
    return sendError(res, 'Production stage not found', 404);
  }

  const {
    status,
    shift,
    inputQty,
    goodQty,
    defectQty,
    reworkQty,
    acceptedReworkQty,
    downtimeMinutes,
    blockedReason,
    remarks,
    overrideQuantityLimit,
    overrideReason,
  } = req.body;

  const projectedGood = stage.goodQty + goodQty + stage.acceptedReworkQty + acceptedReworkQty;
  if (projectedGood > stage.targetQty * 1.1 && !overrideQuantityLimit) {
    return sendError(
      res,
      `Good output (${projectedGood}) exceeds stage target (${stage.targetQty}). Provide an override reason if intentional.`,
      400
    );
  }

  if (overrideQuantityLimit && !overrideReason) {
    return sendError(res, 'Override reason is required when exceeding quantity limit', 400);
  }

  const log = await ProductionLog.create({
    orderId: stage.orderId,
    stageId: stage._id,
    userId: req.user._id,
    shift,
    inputQty,
    goodQty,
    defectQty,
    reworkQty,
    downtimeMinutes,
    remarks: overrideReason ? `${remarks || ''} [Override: ${overrideReason}]`.trim() : remarks,
  });

  stage.inputQty += inputQty;
  stage.goodQty += goodQty;
  stage.defectQty += defectQty;
  stage.reworkQty += reworkQty;
  stage.acceptedReworkQty += acceptedReworkQty;
  stage.downtimeMinutes += downtimeMinutes;
  stage.lastUpdatedAt = new Date();

  if (!stage.actualStart && (goodQty > 0 || inputQty > 0 || status === 'in_progress')) {
    stage.actualStart = new Date();
  }

  if (status) {
    stage.status = status;
    if (status === 'blocked') {
      stage.blockedReason = blockedReason || 'Stage blocked';
    } else {
      stage.blockedReason = '';
    }
    if (status === 'completed' && !stage.actualEnd) {
      stage.actualEnd = new Date();
    }
  } else if (stage.goodQty + stage.acceptedReworkQty >= stage.targetQty) {
    stage.status = 'completed';
    stage.actualEnd = stage.actualEnd || new Date();
  } else if (stage.status === 'not_started' && (goodQty > 0 || inputQty > 0)) {
    stage.status = 'in_progress';
  }

  await stage.save();

  const recalc = await recalculateOrderStatus(stage.orderId);

  await logActivity({
    actorId: req.user._id,
    action: 'stage_progress_recorded',
    entityType: 'stage',
    entityId: stage._id,
    orderId: stage.orderId,
    message: `Recorded ${goodQty} good / ${defectQty} defect units on ${stage.stageName}`,
  });

  return sendSuccess(res, {
    stage: {
      ...stage.toObject(),
      completionPct: computeStageCompletionPct(stage),
    },
    log,
    orderStatus: recalc?.order?.status,
    riskReason: recalc?.order?.riskReason,
  }, 'Stage progress recorded');
});

module.exports = {
  listOrders,
  createOrder,
  getOrderById,
  updateOrder,
  deleteOrder,
  addStage,
  recordStageProgress,
};
