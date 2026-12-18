const { ProductionOrder } = require('../models/ProductionOrder');
const { ProductionStage } = require('../models/ProductionStage');
const { ProductionLog } = require('../models/ProductionLog');

const MS_PER_DAY = 1000 * 60 * 60 * 24;

const diffDays = (later, earlier) => {
  return Math.ceil((new Date(later) - new Date(earlier)) / MS_PER_DAY);
};

/**
 * Computes stage completion percentage (capped at 100%).
 */
const computeStageCompletionPct = (stage) => {
  if (!stage || !stage.targetQty || stage.targetQty <= 0) return 0;
  const completed = (stage.goodQty || 0) + (stage.acceptedReworkQty || 0);
  return Math.min(100, Math.round((completed / stage.targetQty) * 100));
};

/**
 * Computes weighted order completion percentage across its stages.
 */
const computeOrderCompletionPct = (stages) => {
  if (!stages || stages.length === 0) return 0;
  const totalTarget = stages.reduce((sum, s) => sum + (s.targetQty || 0), 0);
  if (totalTarget <= 0) return 0;
  const totalCompleted = stages.reduce(
    (sum, s) => sum + Math.min(s.targetQty || 0, (s.goodQty || 0) + (s.acceptedReworkQty || 0)),
    0
  );
  return Math.min(100, Math.round((totalCompleted / totalTarget) * 100));
};

/**
 * Rule-based delay classification and forecast finish date engine.
 * Evaluates order status, stage delays, blocked stages, and throughput forecast.
 */
const evaluateOrderDelay = ({ order, stages = [], logs = [], now = new Date() }) => {
  if (order.status === 'completed' || order.status === 'cancelled') {
    return {
      calculatedStatus: order.status,
      effectiveStatus: order.status,
      forecastFinishDate: order.actualCompletionDate || order.dueDate,
      delayDays:
        order.status === 'completed' && order.actualCompletionDate
          ? Math.max(0, diffDays(order.actualCompletionDate, order.dueDate))
          : 0,
      riskReason: '',
    };
  }

  const allCompleted = stages.length > 0 && stages.every((s) => s.status === 'completed');
  if (allCompleted) {
    return {
      calculatedStatus: 'completed',
      effectiveStatus: order.manualStatusOverride ? order.status : 'completed',
      forecastFinishDate: now,
      delayDays: Math.max(0, diffDays(now, order.dueDate)),
      riskReason: 'All production stages completed',
    };
  }

  // Check blocked stages
  const blockedStage = stages.find((s) => s.status === 'blocked');
  if (blockedStage) {
    const reasonText = blockedStage.blockedReason
      ? `${blockedStage.stageName} stage is blocked (${blockedStage.blockedReason})`
      : `${blockedStage.stageName} stage is blocked`;

    return {
      calculatedStatus: 'blocked',
      effectiveStatus: order.manualStatusOverride ? order.status : 'at_risk',
      forecastFinishDate: null,
      delayDays: now > new Date(order.dueDate) ? Math.max(1, diffDays(now, order.dueDate)) : 0,
      riskReason: reasonText,
    };
  }

  // Check if order is past due date
  if (now > new Date(order.dueDate)) {
    const daysLate = Math.max(1, diffDays(now, order.dueDate));
    const overdueStage = stages.find(
      (s) => s.status !== 'completed' && now > new Date(s.plannedEnd)
    );
    const riskReason = overdueStage
      ? `Order is ${daysLate} day(s) past due date; ${overdueStage.stageName} is overdue`
      : `Order is ${daysLate} day(s) past due date`;

    return {
      calculatedStatus: 'delayed',
      effectiveStatus: order.manualStatusOverride ? order.status : 'delayed',
      forecastFinishDate: null,
      delayDays: daysLate,
      riskReason,
    };
  }

  // Check overdue individual stages before order due date
  const overdueStage = stages.find(
    (s) => s.status !== 'completed' && now > new Date(s.plannedEnd)
  );

  // Simple throughput forecast from recent logs
  let forecastFinishDate = null;
  if (logs.length > 0 && stages.length > 0) {
    const totalGoodFromLogs = logs.reduce((sum, l) => sum + (l.goodQty || 0), 0);
    const distinctDays = new Set(
      logs.map((l) => new Date(l.date).toISOString().slice(0, 10))
    ).size;

    const avgDailyOutput = distinctDays > 0 ? totalGoodFromLogs / distinctDays : 0;
    const totalRemaining = stages.reduce(
      (sum, s) =>
        sum + Math.max(0, (s.targetQty || 0) - ((s.goodQty || 0) + (s.acceptedReworkQty || 0))),
      0
    );

    if (avgDailyOutput > 0 && totalRemaining > 0) {
      const remainingDays = Math.ceil(totalRemaining / avgDailyOutput);
      forecastFinishDate = new Date(now.getTime() + remainingDays * MS_PER_DAY);
    }
  }

  if (forecastFinishDate && forecastFinishDate > new Date(order.dueDate)) {
    const daysOver = Math.max(1, diffDays(forecastFinishDate, order.dueDate));
    return {
      calculatedStatus: 'at_risk',
      effectiveStatus: order.manualStatusOverride ? order.status : 'at_risk',
      forecastFinishDate,
      delayDays: daysOver,
      riskReason: `Forecast completion exceeds due date by ${daysOver} day(s) at current throughput`,
    };
  }

  if (overdueStage) {
    const stageLateDays = Math.max(1, diffDays(now, overdueStage.plannedEnd));
    return {
      calculatedStatus: 'at_risk',
      effectiveStatus: order.manualStatusOverride ? order.status : 'at_risk',
      forecastFinishDate,
      delayDays: stageLateDays,
      riskReason: `${overdueStage.stageName} stage is ${stageLateDays} day(s) behind plan`,
    };
  }

  const anyStarted = stages.some((s) => s.status === 'in_progress' || s.status === 'completed');
  const defaultStatus = anyStarted ? 'in_progress' : 'planned';

  return {
    calculatedStatus: 'on_track',
    effectiveStatus: order.manualStatusOverride ? order.status : defaultStatus,
    forecastFinishDate,
    delayDays: 0,
    riskReason: '',
  };
};

/**
 * Re-evaluates and persists the order's calculatedStatus, effective status, forecast, and riskReason.
 */
const recalculateOrderStatus = async (orderId) => {
  const order = await ProductionOrder.findById(orderId);
  if (!order) return null;

  const [stages, logs] = await Promise.all([
    ProductionStage.find({ orderId }).sort({ sequence: 1 }),
    ProductionLog.find({ orderId }).sort({ date: -1 }).limit(50),
  ]);

  const evaluation = evaluateOrderDelay({ order, stages, logs });

  order.calculatedStatus = evaluation.calculatedStatus;
  order.forecastFinishDate = evaluation.forecastFinishDate;
  order.riskReason = evaluation.riskReason;

  if (!order.manualStatusOverride && order.status !== 'draft' && order.status !== 'cancelled') {
    order.status = evaluation.effectiveStatus;
    if (evaluation.effectiveStatus === 'completed' && !order.actualCompletionDate) {
      order.actualCompletionDate = new Date();
    }
  }

  await order.save();
  return { order, stages, evaluation };
};

module.exports = {
  computeStageCompletionPct,
  computeOrderCompletionPct,
  evaluateOrderDelay,
  recalculateOrderStatus,
};
