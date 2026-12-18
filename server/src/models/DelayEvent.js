const mongoose = require('mongoose');

const DELAY_REASONS = [
  'machine_breakdown',
  'material_shortage',
  'labour_shortage',
  'quality_rework',
  'power_issue',
  'planning_issue',
  'other',
];

const delayEventSchema = new mongoose.Schema(
  {
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProductionOrder',
      required: true,
    },
    stageId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProductionStage',
      default: null,
    },
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    reason: {
      type: String,
      enum: DELAY_REASONS,
      required: true,
    },
    startAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    endAt: {
      type: Date,
      default: null,
    },
    lostMinutes: {
      type: Number,
      required: true,
      min: 1,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { timestamps: true }
);

delayEventSchema.index({ orderId: 1, createdAt: -1 });
delayEventSchema.index({ reason: 1 });

module.exports = {
  DelayEvent: mongoose.model('DelayEvent', delayEventSchema),
  DELAY_REASONS,
};
