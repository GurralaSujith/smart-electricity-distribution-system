const express = require('express');
const {
  getAreas,
  createArea,
  getAreaById,
  updateArea,
  deleteArea,
} = require('../controllers/areaController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(protect);

router.route('/').get(getAreas).post(createArea);
router.route('/:id').get(getAreaById).put(updateArea).delete(deleteArea);

module.exports = router;
