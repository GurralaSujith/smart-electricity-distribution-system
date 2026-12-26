const mongoose = require('mongoose');

const electricityReadingSchema = new mongoose.Schema(
  {
    area: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Area',
      required: true,
      index: true,
    },
    demand: {
      type: Number,
      required: true,
      min: 0,
    },
    availableSupply: {
      type: Number,
      required: true,
      min: 0,
    },
    consumption: {
      type: Number,
      required: true,
      min: 0,
    },
    shortage: {
      type: Number,
      required: true,
      min: 0,
    },
    demandToSupplyRatio: {
      type: Number,
      required: true,
      min: 0,
    },
    riskLevel: {
      type: String,
      enum: ['Normal', 'Low Risk', 'Medium Risk', 'High Risk', 'Critical'],
      default: 'Normal',
    },
    isSimulated: {
      type: Boolean,
      default: true,
    },
    recordedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('ElectricityReading', electricityReadingSchema);
