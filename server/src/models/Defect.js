const mongoose = require('mongoose');

const DEFECT_SEVERITIES = ['minor', 'major', 'critical'];
const DEFECT_STATUSES = [
  'open',
  'under_review',
  'rework',
  'accepted_deviation',
  'closed',
];
const DEFECT_CATEGORIES = [
  'Fabric',
  'Cutting',
  'Stitching',
  'Finishing',
  'Measurement',
  'Packing',
  'Other',
];

const defectSchema = new mongoose.Schema(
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
    detectedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    category: {
      type: String,
      enum: DEFECT_CATEGORIES,
      default: 'Stitching',
    },
    defectType: {
      type: String,
      required: true,
      trim: true,
    },
    severity: {
      type: String,
      enum: DEFECT_SEVERITIES,
      default: 'minor',
    },
    quantityAffected: {
      type: Number,
      required: true,
      min: 1,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: DEFECT_STATUSES,
      default: 'open',
    },
    rootCause: {
      type: String,
      trim: true,
      default: '',
    },
    correctiveAction: {
      type: String,
      trim: true,
      default: '',
    },
    responsiblePerson: {
      type: String,
      trim: true,
      default: '',
    },
    targetClosureDate: {
      type: Date,
      default: null,
    },
    closureDate: {
      type: Date,
      default: null,
    },
    machineCode: {
      type: String,
      trim: true,
      default: '',
    },
    line: {
      type: String,
      trim: true,
      default: '',
    },
    shift: {
      type: String,
      enum: ['morning', 'afternoon', 'night', ''],
      default: '',
    },
    evidence: {
      filename: { type: String, default: '' },
      originalName: { type: String, default: '' },
      mimetype: { type: String, default: '' },
      size: { type: Number, default: 0 },
      url: { type: String, default: '' },
    },
  },
  { timestamps: true }
);

defectSchema.index({ orderId: 1, stageId: 1 });
defectSchema.index({ status: 1, severity: 1, createdAt: -1 });
defectSchema.index({ category: 1 });

module.exports = {
  Defect: mongoose.model('Defect', defectSchema),
  DEFECT_SEVERITIES,
  DEFECT_STATUSES,
  DEFECT_CATEGORIES,
};
