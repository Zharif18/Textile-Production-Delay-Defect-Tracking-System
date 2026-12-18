const { ProductionOrder } = require('../models/ProductionOrder');
const { ProductionStage } = require('../models/ProductionStage');
const { ProductionLog } = require('../models/ProductionLog');
const { Defect } = require('../models/Defect');
const { DelayEvent } = require('../models/DelayEvent');
const { ActivityLog } = require('../models/ActivityLog');
const { computeOrderCompletionPct } = require('../services/delayService');
const { sendSuccess, asyncHandler } = require('../utils/apiResponse');

const getDashboardSummary = asyncHandler(async (req, res) => {
  const { from, to, priority, line } = req.query;

  const orderFilter = {};
  if (priority) orderFilter.priority = priority;
  if (line) orderFilter.productionLine = line;
  if (from || to) {
    orderFilter.createdAt = {};
    if (from) orderFilter.createdAt.$gte = new Date(from);
    if (to) orderFilter.createdAt.$lte = new Date(to);
  }

  const orders = await ProductionOrder.find(orderFilter).sort({ dueDate: 1 });
  const orderIds = orders.map((o) => o._id);

  const [stages, logs, defects, delays, recentActivity] = await Promise.all([
    ProductionStage.find({ orderId: { $in: orderIds } }),
    ProductionLog.find({ orderId: { $in: orderIds } }).sort({ date: 1 }),
    Defect.find({ orderId: { $in: orderIds } }),
    DelayEvent.find({ orderId: { $in: orderIds } }),
    ActivityLog.find()
      .populate('actorId', 'name role')
      .sort({ createdAt: -1 })
      .limit(12),
  ]);

  const statusCounts = {
    draft: 0,
    planned: 0,
    in_progress: 0,
    at_risk: 0,
    delayed: 0,
    completed: 0,
    cancelled: 0,
  };

  for (const order of orders) {
    statusCounts[order.status] = (statusCounts[order.status] || 0) + 1;
  }

  const activeOrders =
    statusCounts.planned +
    statusCounts.in_progress +
    statusCounts.at_risk +
    statusCounts.delayed;

  const totalGood = logs.reduce((sum, l) => sum + (l.goodQty || 0), 0);
  const totalDefective = logs.reduce((sum, l) => sum + (l.defectQty || 0), 0);
  const totalInspected = totalGood + totalDefective;
  const overallDefectRate =
    totalInspected > 0 ? Number(((totalDefective / totalInspected) * 100).toFixed(2)) : 0;

  const totalDowntimeMinutes =
    stages.reduce((sum, s) => sum + (s.downtimeMinutes || 0), 0) +
    delays.reduce((sum, d) => sum + (d.lostMinutes || 0), 0);

  const openCriticalDefects = defects.filter(
    (d) => d.severity === 'critical' && d.status !== 'closed'
  ).length;

  // Daily production output trend
  const trendMap = new Map();
  for (const log of logs) {
    const day = new Date(log.date).toISOString().slice(0, 10);
    if (!trendMap.has(day)) {
      trendMap.set(day, { date: day, goodQty: 0, defectQty: 0, reworkQty: 0 });
    }
    const entry = trendMap.get(day);
    entry.goodQty += log.goodQty || 0;
    entry.defectQty += log.defectQty || 0;
    entry.reworkQty += log.reworkQty || 0;
  }
  const outputTrend = Array.from(trendMap.values()).slice(-14);

  // Order status distribution
  const orderStatusDistribution = Object.entries(statusCounts)
    .filter(([, count]) => count > 0)
    .map(([status, count]) => ({ status, count }));

  // Defects by category (defect occurrences)
  const defectCatMap = new Map();
  for (const d of defects) {
    const cat = d.category || 'Other';
    defectCatMap.set(cat, (defectCatMap.get(cat) || 0) + (d.quantityAffected || 1));
  }
  const defectsByCategory = Array.from(defectCatMap.entries()).map(([category, count]) => ({
    category,
    count,
  }));

  // Delays by reason
  const delayReasonMap = new Map();
  for (const d of delays) {
    const reason = d.reason || 'other';
    if (!delayReasonMap.has(reason)) {
      delayReasonMap.set(reason, { reason, count: 0, lostMinutes: 0 });
    }
    const entry = delayReasonMap.get(reason);
    entry.count += 1;
    entry.lostMinutes += d.lostMinutes || 0;
  }
  const delaysByReason = Array.from(delayReasonMap.values());

  // Stages grouped for completion on attention orders
  const stagesByOrder = new Map();
  for (const s of stages) {
    const key = String(s.orderId);
    if (!stagesByOrder.has(key)) stagesByOrder.set(key, []);
    stagesByOrder.get(key).push(s);
  }

  const ordersRequiringAttention = orders
    .filter((o) => o.status === 'delayed' || o.status === 'at_risk')
    .slice(0, 8)
    .map((o) => ({
      id: o._id,
      orderCode: o.orderCode,
      customerName: o.customerName,
      productName: o.productName,
      priority: o.priority,
      status: o.status,
      dueDate: o.dueDate,
      riskReason: o.riskReason,
      completionPct: computeOrderCompletionPct(stagesByOrder.get(String(o._id)) || []),
    }));

  return sendSuccess(res, {
    kpis: {
      totalOrders: orders.length,
      activeOrders,
      atRiskOrders: statusCounts.at_risk,
      delayedOrders: statusCounts.delayed,
      completedOrders: statusCounts.completed,
      totalUnitsProduced: totalGood,
      overallDefectRate,
      openCriticalDefects,
      totalDowntimeHours: Number((totalDowntimeMinutes / 60).toFixed(1)),
    },
    charts: {
      outputTrend,
      orderStatusDistribution,
      defectsByCategory,
      delaysByReason,
    },
    ordersRequiringAttention,
    recentActivity,
  });
});

const escapeCsv = (val) => {
  const str = String(val ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

const toCsv = (headers, rows) => {
  const headLine = headers.map((h) => escapeCsv(h.label)).join(',');
  const bodyLines = rows.map((row) =>
    headers.map((h) => escapeCsv(row[h.key])).join(',')
  );
  return [headLine, ...bodyLines].join('\n');
};

const getProductionReport = asyncHandler(async (req, res) => {
  const { type = 'orders', format = 'json', status, from, to } = req.query;

  const dateFilter = {};
  if (from) dateFilter.$gte = new Date(from);
  if (to) dateFilter.$lte = new Date(to);

  let rows = [];
  let headers = [];

  if (type === 'defects') {
    const query = {};
    if (status) query.status = status;
    if (from || to) query.createdAt = dateFilter;

    const defects = await Defect.find(query)
      .populate('orderId', 'orderCode customerName')
      .populate('stageId', 'stageName')
      .sort({ createdAt: -1 });

    headers = [
      { key: 'orderCode', label: 'Order Code' },
      { key: 'stage', label: 'Stage' },
      { key: 'category', label: 'Category' },
      { key: 'defectType', label: 'Defect Type' },
      { key: 'severity', label: 'Severity' },
      { key: 'quantityAffected', label: 'Qty Affected' },
      { key: 'status', label: 'Disposition' },
      { key: 'correctiveAction', label: 'Corrective Action' },
      { key: 'createdAt', label: 'Reported At' },
    ];

    rows = defects.map((d) => ({
      orderCode: d.orderId?.orderCode || '-',
      stage: d.stageId?.stageName || '-',
      category: d.category,
      defectType: d.defectType,
      severity: d.severity,
      quantityAffected: d.quantityAffected,
      status: d.status,
      correctiveAction: d.correctiveAction || '-',
      createdAt: new Date(d.createdAt).toISOString().slice(0, 10),
    }));
  } else if (type === 'delays') {
    const query = {};
    if (from || to) query.startAt = dateFilter;

    const delays = await DelayEvent.find(query)
      .populate('orderId', 'orderCode customerName')
      .populate('stageId', 'stageName')
      .sort({ startAt: -1 });

    headers = [
      { key: 'orderCode', label: 'Order Code' },
      { key: 'stage', label: 'Stage' },
      { key: 'reason', label: 'Delay Reason' },
      { key: 'lostMinutes', label: 'Lost Minutes' },
      { key: 'notes', label: 'Notes' },
      { key: 'startAt', label: 'Start Time' },
    ];

    rows = delays.map((d) => ({
      orderCode: d.orderId?.orderCode || '-',
      stage: d.stageId?.stageName || 'Order-wide',
      reason: d.reason,
      lostMinutes: d.lostMinutes,
      notes: d.notes || '-',
      startAt: new Date(d.startAt).toISOString().slice(0, 10),
    }));
  } else {
    const query = {};
    if (status) query.status = status;
    if (from || to) query.dueDate = dateFilter;

    const orders = await ProductionOrder.find(query).sort({ dueDate: 1 });
    const stages = await ProductionStage.find({
      orderId: { $in: orders.map((o) => o._id) },
    });

    const stagesByOrder = new Map();
    for (const s of stages) {
      const key = String(s.orderId);
      if (!stagesByOrder.has(key)) stagesByOrder.set(key, []);
      stagesByOrder.get(key).push(s);
    }

    headers = [
      { key: 'orderCode', label: 'Order Code' },
      { key: 'customerName', label: 'Customer' },
      { key: 'productName', label: 'Product' },
      { key: 'quantity', label: 'Quantity' },
      { key: 'priority', label: 'Priority' },
      { key: 'status', label: 'Status' },
      { key: 'completionPct', label: 'Completion %' },
      { key: 'dueDate', label: 'Due Date' },
      { key: 'riskReason', label: 'Risk / Delay Reason' },
    ];

    rows = orders.map((o) => ({
      orderCode: o.orderCode,
      customerName: o.customerName,
      productName: o.productName,
      quantity: `${o.quantity} ${o.unit}`,
      priority: o.priority,
      status: o.status,
      completionPct: `${computeOrderCompletionPct(stagesByOrder.get(String(o._id)) || [])}%`,
      dueDate: new Date(o.dueDate).toISOString().slice(0, 10),
      riskReason: o.riskReason || '-',
    }));
  }

  if (format === 'csv') {
    const csv = toCsv(headers, rows);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="textile-${type}-report.csv"`);
    return res.status(200).send(csv);
  }

  return sendSuccess(res, {
    type,
    filters: { status: status || 'all', from: from || null, to: to || null },
    headers,
    rows,
  });
});

module.exports = {
  getDashboardSummary,
  getProductionReport,
};
