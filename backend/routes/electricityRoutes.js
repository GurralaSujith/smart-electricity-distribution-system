const express = require('express');
const {
  getReadings,
  createReading,
  getSummary,
} = require('../controllers/electricityController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.route('/readings').get(getReadings).post(createReading);
router.get('/summary', getSummary);

module.exports = router;
