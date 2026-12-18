const fs = require('fs');
const path = require('path');
const env = require('../config/env');
const { Defect } = require('../models/Defect');
const { ProductionOrder } = require('../models/ProductionOrder');
const { ProductionStage } = require('../models/ProductionStage');
const { logActivity } = require('../services/activityService');
const { sendSuccess, sendError, asyncHandler } = require('../utils/apiResponse');

const createDefect = asyncHandler(async (req, res) => {
  const order = await ProductionOrder.findById(req.params.id);
  if (!order) {
    return sendError(res, 'Production order not found', 404);
  }

  const stage = await ProductionStage.findOne({
    _id: req.body.stageId,
    orderId: order._id,
  });
  if (!stage) {
    return sendError(res, 'Stage not found for this production order', 404);
  }

  const evidence = req.file
    ? {
        filename: req.file.filename,
        originalName: req.file.originalname,
        mimetype: req.file.mimetype,
        size: req.file.size,
        url: `/uploads/${req.file.filename}`,
      }
    : undefined;

  const defect = await Defect.create({
    ...req.body,
    orderId: order._id,
    stageId: stage._id,
    detectedBy: req.user._id,
    line: req.body.line || stage.line || order.productionLine,
    evidence,
  });

  await logActivity({
    actorId: req.user._id,
    action: 'defect_logged',
    entityType: 'defect',
    entityId: defect._id,
    orderId: order._id,
    message: `Logged ${defect.severity} defect (${defect.defectType}, qty ${defect.quantityAffected}) at ${stage.stageName}`,
  });

  return sendSuccess(res, { defect }, 'Defect logged successfully', 201);
});

const listDefects = asyncHandler(async (req, res) => {
  const {
    status,
    severity,
    category,
    orderId,
    search,
    page = 1,
    limit = 20,
  } = req.query;

  const query = {};
  if (status) query.status = status;
  if (severity) query.severity = severity;
  if (category) query.category = category;
  if (orderId) query.orderId = orderId;
  if (search) {
    const regex = new RegExp(search, 'i');
    query.$or = [
      { defectType: regex },
      { description: regex },
      { rootCause: regex },
    ];
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  const [defects, total] = await Promise.all([
    Defect.find(query)
      .populate('orderId', 'orderCode productName customerName')
      .populate('stageId', 'stageName')
      .populate('detectedBy', 'name role')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum),
    Defect.countDocuments(query),
  ]);

  return sendSuccess(res, {
    defects,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      pages: Math.ceil(total / limitNum),
    },
  });
});

const updateDefect = asyncHandler(async (req, res) => {
  const defect = await Defect.findById(req.params.id);
  if (!defect) {
    return sendError(res, 'Defect not found', 404);
  }

  Object.assign(defect, req.body);
  if (req.body.status === 'closed' && !defect.closureDate) {
    defect.closureDate = new Date();
  }
  await defect.save();

  await logActivity({
    actorId: req.user._id,
    action: 'defect_updated',
    entityType: 'defect',
    entityId: defect._id,
    orderId: defect.orderId,
    message: `Updated defect ${defect.defectType} status to ${defect.status}`,
  });

  return sendSuccess(res, { defect }, 'Defect updated successfully');
});

const removeDefectEvidence = asyncHandler(async (req, res) => {
  const defect = await Defect.findById(req.params.id);
  if (!defect) {
    return sendError(res, 'Defect not found', 404);
  }

  if (defect.evidence && defect.evidence.filename) {
    const filePath = path.join(env.uploadDir, defect.evidence.filename);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
    defect.evidence = {
      filename: '',
      originalName: '',
      mimetype: '',
      size: 0,
      url: '',
    };
    await defect.save();
  }

  return sendSuccess(res, { defect }, 'Evidence removed');
});

module.exports = {
  createDefect,
  listDefects,
  updateDefect,
  removeDefectEvidence,
};
