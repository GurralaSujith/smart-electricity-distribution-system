const express = require('express');
const {
  calculateDistribution,
  getDistributionHistory,
  getLatestDistribution,
  resetDemoScenario,
} = require('../controllers/distributionController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.post('/calculate', calculateDistribution);
router.get('/history', getDistributionHistory);
router.get('/latest', getLatestDistribution);
router.post('/reset-demo', resetDemoScenario);

module.exports = router;
