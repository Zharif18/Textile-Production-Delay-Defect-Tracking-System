const mongoose = require('mongoose');

const STAGE_STATUSES = ['not_started', 'in_progress', 'blocked', 'completed'];

const DEFAULT_STAGES = [
  'Fabric Preparation',
  'Cutting',
  'Stitching',
  'Finishing',
  'Quality Inspection',
  'Packing',
  'Dispatch',
];

const productionStageSchema = new mongoose.Schema(
  {
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProductionOrder',
      required: true,
    },
    stageName: {
      type: String,
      required: true,
      trim: true,
    },
    sequence: {
      type: Number,
      required: true,
      min: 1,
    },
    plannedStart: {
      type: Date,
      required: true,
    },
    plannedEnd: {
      type: Date,
      required: true,
    },
    actualStart: {
      type: Date,
      default: null,
    },
    actualEnd: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: STAGE_STATUSES,
      default: 'not_started',
    },
    targetQty: {
      type: Number,
      required: true,
      min: 1,
    },
    inputQty: {
      type: Number,
      default: 0,
      min: 0,
    },
    goodQty: {
      type: Number,
      default: 0,
      min: 0,
    },
    defectQty: {
      type: Number,
      default: 0,
      min: 0,
    },
    reworkQty: {
      type: Number,
      default: 0,
      min: 0,
    },
    acceptedReworkQty: {
      type: Number,
      default: 0,
      min: 0,
    },
    downtimeMinutes: {
      type: Number,
      default: 0,
      min: 0,
    },
    line: {
      type: String,
      trim: true,
      default: 'Line A',
    },
    blockedReason: {
      type: String,
      trim: true,
      default: '',
    },
    lastUpdatedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

productionStageSchema.index({ orderId: 1, sequence: 1 }, { unique: true });
productionStageSchema.index({ status: 1, plannedEnd: 1 });

module.exports = {
  ProductionStage: mongoose.model('ProductionStage', productionStageSchema),
  STAGE_STATUSES,
  DEFAULT_STAGES,
};
