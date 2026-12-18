const mongoose = require('mongoose');

const ORDER_STATUSES = [
  'draft',
  'planned',
  'in_progress',
  'at_risk',
  'delayed',
  'completed',
  'cancelled',
];

const ORDER_PRIORITIES = ['low', 'medium', 'high', 'urgent'];

const productionOrderSchema = new mongoose.Schema(
  {
    orderCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    customerName: {
      type: String,
      required: true,
      trim: true,
    },
    productName: {
      type: String,
      required: true,
      trim: true,
    },
    material: {
      type: String,
      required: true,
      trim: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
    },
    unit: {
      type: String,
      default: 'pieces',
      trim: true,
    },
    priority: {
      type: String,
      enum: ORDER_PRIORITIES,
      default: 'medium',
    },
    plannedStartDate: {
      type: Date,
      required: true,
    },
    dueDate: {
      type: Date,
      required: true,
    },
    actualCompletionDate: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: ORDER_STATUSES,
      default: 'planned',
    },
    calculatedStatus: {
      type: String,
      enum: [...ORDER_STATUSES, 'blocked', 'on_track'],
      default: 'on_track',
    },
    manualStatusOverride: {
      type: Boolean,
      default: false,
    },
    overrideReason: {
      type: String,
      trim: true,
      default: '',
    },
    forecastFinishDate: {
      type: Date,
      default: null,
    },
    riskReason: {
      type: String,
      default: '',
    },
    productionLine: {
      type: String,
      trim: true,
      default: 'Line A',
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

productionOrderSchema.index({ status: 1, dueDate: 1 });
productionOrderSchema.index({ priority: 1, createdAt: -1 });
productionOrderSchema.index({ customerName: 1 });

module.exports = {
  ProductionOrder: mongoose.model('ProductionOrder', productionOrderSchema),
  ORDER_STATUSES,
  ORDER_PRIORITIES,
};
