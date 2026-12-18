const express = require('express');
const { recordStageProgress } = require('../controllers/orderController');
const { auth } = require('../middleware/auth');
const { allowRoles } = require('../middleware/roles');
const { validate } = require('../middleware/validate');
const { stageProgressSchema } = require('../validators/orderValidator');

const router = express.Router();

router.use(auth);

router.patch(
  '/:stageId/progress',
  allowRoles('admin', 'manager', 'supervisor', 'operator'),
  validate(stageProgressSchema),
  recordStageProgress
);

module.exports = router;
