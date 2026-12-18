const { z } = require('zod');
const { ORDER_PRIORITIES, ORDER_STATUSES } = require('../models/ProductionOrder');
const { STAGE_STATUSES } = require('../models/ProductionStage');

const stageInputSchema = z.object({
  stageName: z.string().trim().min(2, 'Stage name is required'),
  sequence: z.number().int().min(1),
  plannedStart: z.coerce.date(),
  plannedEnd: z.coerce.date(),
  targetQty: z.number().min(1).optional(),
  line: z.string().trim().optional(),
});

const createOrderSchema = z
  .object({
    orderCode: z.string().trim().min(2, 'Order code is required').max(40),
    customerName: z.string().trim().min(2, 'Customer name is required').max(120),
    productName: z.string().trim().min(2, 'Product name is required').max(120),
    material: z.string().trim().min(2, 'Material/fabric is required').max(120),
    quantity: z.coerce.number().int().min(1, 'Quantity must be at least 1'),
    unit: z.string().trim().min(1).max(30).default('pieces'),
    priority: z.enum(ORDER_PRIORITIES).default('medium'),
    plannedStartDate: z.coerce.date(),
    dueDate: z.coerce.date(),
    productionLine: z.string().trim().max(50).optional(),
    notes: z.string().trim().max(1000).optional(),
    stages: z.array(stageInputSchema).optional(),
  })
  .refine((data) => data.dueDate >= data.plannedStartDate, {
    message: 'Due date must be on or after planned start date',
    path: ['dueDate'],
  });

const updateOrderSchema = z
  .object({
    customerName: z.string().trim().min(2).max(120).optional(),
    productName: z.string().trim().min(2).max(120).optional(),
    material: z.string().trim().min(2).max(120).optional(),
    quantity: z.coerce.number().int().min(1).optional(),
    unit: z.string().trim().min(1).max(30).optional(),
    priority: z.enum(ORDER_PRIORITIES).optional(),
    plannedStartDate: z.coerce.date().optional(),
    dueDate: z.coerce.date().optional(),
    status: z.enum(ORDER_STATUSES).optional(),
    manualStatusOverride: z.boolean().optional(),
    overrideReason: z.string().trim().max(300).optional(),
    productionLine: z.string().trim().max(50).optional(),
    notes: z.string().trim().max(1000).optional(),
  })
  .refine(
    (data) => {
      if (data.plannedStartDate && data.dueDate) {
        return data.dueDate >= data.plannedStartDate;
      }
      return true;
    },
    {
      message: 'Due date must be on or after planned start date',
      path: ['dueDate'],
    }
  );

const addStageSchema = z
  .object({
    stageName: z.string().trim().min(2).max(80),
    sequence: z.coerce.number().int().min(1),
    plannedStart: z.coerce.date(),
    plannedEnd: z.coerce.date(),
    targetQty: z.coerce.number().int().min(1),
    line: z.string().trim().max(50).optional(),
  })
  .refine((data) => data.plannedEnd >= data.plannedStart, {
    message: 'Stage planned end must be on or after planned start',
    path: ['plannedEnd'],
  });

const stageProgressSchema = z.object({
  status: z.enum(STAGE_STATUSES).optional(),
  shift: z.enum(['morning', 'afternoon', 'night']).default('morning'),
  inputQty: z.coerce.number().min(0, 'Input quantity cannot be negative').default(0),
  goodQty: z.coerce.number().min(0, 'Good quantity cannot be negative').default(0),
  defectQty: z.coerce.number().min(0, 'Defect quantity cannot be negative').default(0),
  reworkQty: z.coerce.number().min(0, 'Rework quantity cannot be negative').default(0),
  acceptedReworkQty: z.coerce.number().min(0, 'Accepted rework cannot be negative').default(0),
  downtimeMinutes: z.coerce.number().min(0, 'Downtime cannot be negative').default(0),
  blockedReason: z.string().trim().max(300).optional(),
  remarks: z.string().trim().max(500).optional(),
  overrideQuantityLimit: z.boolean().optional(),
  overrideReason: z.string().trim().max(300).optional(),
});

module.exports = {
  createOrderSchema,
  updateOrderSchema,
  addStageSchema,
  stageProgressSchema,
};
