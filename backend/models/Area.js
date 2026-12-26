const mongoose = require('mongoose');

const areaSchema = new mongoose.Schema(
  {
    areaCode: {
      type: String,
      required: [true, 'Area ID / Code is required'],
      unique: true,
      uppercase: true,
      trim: true,
      maxlength: [20, 'Area ID cannot exceed 20 characters'],
    },
    name: {
      type: String,
      required: [true, 'Area name is required'],
      trim: true,
      maxlength: [100, 'Area name cannot exceed 100 characters'],
    },
    sectorType: {
      type: String,
      enum: [
        'Healthcare & Critical',
        'Commercial & Transit',
        'Residential',
        'Industrial',
        'Mixed',
      ],
      default: 'Mixed',
    },
    population: {
      type: Number,
      required: [true, 'Population is required'],
      min: [0, 'Population cannot be negative'],
    },
    electricityDemand: {
      type: Number,
      required: [true, 'Electricity demand (MW) is required'],
      min: [0, 'Electricity demand cannot be negative'],
    },
    availableElectricity: {
      type: Number,
      required: [true, 'Available electricity (MW) is required'],
      min: [0, 'Available electricity cannot be negative'],
    },
    currentAllocation: {
      type: Number,
      required: [true, 'Current allocation (MW) is required'],
      min: [0, 'Current allocation cannot be negative'],
    },
    priorityLevel: {
      type: Number,
      required: [true, 'Priority level (1-5) is required'],
      min: [1, 'Priority level must be between 1 (highest) and 5 (lowest)'],
      max: [5, 'Priority level must be between 1 (highest) and 5 (lowest)'],
    },
    // Relative coupling affinity to the 3 primary grid power sources (normalized during matrix construction)
    sourceWeights: {
      solarHydro: { type: Number, default: 0.35, min: 0, max: 1 },
      thermalBase: { type: Number, default: 0.45, min: 0, max: 1 },
      gridReserve: { type: Number, default: 0.2, min: 0, max: 1 },
    },
    substation: {
      type: String,
      trim: true,
      default: 'Primary Grid Bus',
    },
    status: {
      type: String,
      enum: ['Optimal', 'Shortage', 'Overload Risk', 'Critical'],
      default: 'Optimal',
    },
    riskLevel: {
      type: String,
      enum: ['Normal', 'Low Risk', 'Medium Risk', 'High Risk', 'Critical'],
      default: 'Normal',
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Area', areaSchema);
