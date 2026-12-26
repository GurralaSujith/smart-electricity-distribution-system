const mongoose = require('mongoose');

const electricityAllocationSchema = new mongoose.Schema(
  {
    historyRun: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DistributionHistory',
      required: true,
      index: true,
    },
    area: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Area',
      required: true,
      index: true,
    },
    priorityLevel: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },
    demand: {
      type: Number,
      required: true,
      min: 0,
    },
    previousAllocation: {
      type: Number,
      required: true,
      min: 0,
    },
    recommendedAllocation: {
      type: Number,
      required: true,
      min: 0,
    },
    shortageBefore: {
      type: Number,
      required: true,
      min: 0,
    },
    shortageAfter: {
      type: Number,
      required: true,
      min: 0,
    },
    fulfillmentPercent: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    riskBefore: {
      type: String,
      enum: ['Normal', 'Low Risk', 'Medium Risk', 'High Risk', 'Critical'],
      required: true,
    },
    riskAfter: {
      type: String,
      enum: ['Normal', 'Low Risk', 'Medium Risk', 'High Risk', 'Critical'],
      required: true,
    },
    sourceBreakdown: {
      solarHydro: { type: Number, default: 0 },
      thermalBase: { type: Number, default: 0 },
      gridReserve: { type: Number, default: 0 },
    },
    explanation: {
      type: String,
      required: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('ElectricityAllocation', electricityAllocationSchema);
