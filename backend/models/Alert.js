const mongoose = require('mongoose');

const alertSchema = new mongoose.Schema(
  {
    area: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Area',
      default: null,
      index: true,
    },
    type: {
      type: String,
      enum: [
        'Shortage',
        'High Demand',
        'Overload Risk',
        'Allocation Updated',
        'Supply Restored',
      ],
      required: true,
    },
    severity: {
      type: String,
      enum: ['Info', 'Low Risk', 'Medium Risk', 'High Risk', 'Critical'],
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    recommendedAction: {
      type: String,
      default: '',
      trim: true,
    },
    metricsSnapshot: {
      demand: { type: Number, default: 0 },
      supply: { type: Number, default: 0 },
      shortage: { type: Number, default: 0 },
      shortagePercent: { type: Number, default: 0 },
    },
    status: {
      type: String,
      enum: ['Active', 'Acknowledged', 'Resolved'],
      default: 'Active',
      index: true,
    },
    isSimulated: {
      type: Boolean,
      default: true,
    },
    acknowledgedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    acknowledgedAt: {
      type: Date,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Alert', alertSchema);
