const Alert = require('../models/Alert');

/**
 * GET /api/alerts
 */
const getAlerts = async (req, res, next) => {
  try {
    const { status, severity, type, limit = 50 } = req.query;
    const filter = {};
    if (status && status !== 'ALL') filter.status = status;
    if (severity && severity !== 'ALL') filter.severity = severity;
    if (type && type !== 'ALL') filter.type = type;

    const alerts = await Alert.find(filter)
      .populate('area', 'areaCode name priorityLevel sectorType')
      .populate('acknowledgedBy', 'name email')
      .sort({ createdAt: -1 })
      .limit(Math.min(200, Number(limit) || 50));

    res.json({
      success: true,
      count: alerts.length,
      data: alerts,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/alerts/:id
 */
const updateAlertStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!['Active', 'Acknowledged', 'Resolved'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be Active, Acknowledged, or Resolved.',
      });
    }

    const alert = await Alert.findById(req.params.id);
    if (!alert) {
      return res.status(404).json({ success: false, message: 'Alert not found.' });
    }

    alert.status = status;
    if (status === 'Acknowledged' || status === 'Resolved') {
      alert.acknowledgedBy = req.user ? req.user._id : undefined;
      alert.acknowledgedAt = new Date();
    }
    await alert.save();

    const populated = await Alert.findById(alert._id)
      .populate('area', 'areaCode name priorityLevel')
      .populate('acknowledgedBy', 'name email');

    res.json({
      success: true,
      data: populated,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = { getAlerts, updateAlertStatus };
