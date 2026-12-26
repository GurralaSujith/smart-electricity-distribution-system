const mongoose = require('mongoose');

const distributionHistorySchema = new mongoose.Schema(
  {
    triggeredBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    totalSupplyAvailable: {
      type: Number,
      required: true,
      min: 0,
    },
    totalDemand: {
      type: Number,
      required: true,
      min: 0,
    },
    totalAllocated: {
      type: Number,
      required: true,
      min: 0,
    },
    totalShortageBefore: {
      type: Number,
      required: true,
      min: 0,
    },
    totalShortageAfter: {
      type: Number,
      required: true,
      min: 0,
    },
    allocationEfficiency: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    gridStatusBefore: {
      type: String,
      required: true,
    },
    gridStatusAfter: {
      type: String,
      required: true,
    },
    // Stores explicit vectors, distribution matrix, and linear equation solver trace
    linearAlgebraSnapshot: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    allocations: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'ElectricityAllocation',
      },
    ],
    appliedToGrid: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('DistributionHistory', distributionHistorySchema);
