const express = require('express');
const { getAlerts, updateAlertStatus } = require('../controllers/alertController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.get('/', getAlerts);
router.put('/:id', updateAlertStatus);

module.exports = router;
