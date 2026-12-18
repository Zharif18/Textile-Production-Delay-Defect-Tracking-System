const mongoose = require('mongoose');

const productionLogSchema = new mongoose.Schema(
  {
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProductionOrder',
      required: true,
    },
    stageId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProductionStage',
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    date: {
      type: Date,
      default: Date.now,
    },
    shift: {
      type: String,
      enum: ['morning', 'afternoon', 'night'],
      default: 'morning',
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
    downtimeMinutes: {
      type: Number,
      default: 0,
      min: 0,
    },
    remarks: {
      type: String,
      trim: true,
      default: '',
    },
  },
  { timestamps: true }
);

productionLogSchema.index({ orderId: 1, stageId: 1, date: -1 });
productionLogSchema.index({ date: -1 });

module.exports = {
  ProductionLog: mongoose.model('ProductionLog', productionLogSchema),
};
