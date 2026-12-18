const mongoose = require('mongoose');

const machineSchema = new mongoose.Schema(
  {
    machineCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    line: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: ['operational', 'maintenance', 'down'],
      default: 'operational',
    },
    lastMaintenanceAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = {
  Machine: mongoose.model('Machine', machineSchema),
};
