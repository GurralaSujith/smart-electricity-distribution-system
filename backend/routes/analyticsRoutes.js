const express = require('express');
const {
  getOverview,
  getConsumption,
  getDistributionAnalytics,
} = require('../controllers/analyticsController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.get('/overview', getOverview);
router.get('/consumption', getConsumption);
router.get('/distribution', getDistributionAnalytics);

module.exports = router;
