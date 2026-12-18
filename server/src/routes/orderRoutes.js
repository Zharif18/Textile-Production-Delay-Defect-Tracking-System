const express = require('express');
const {
  listOrders,
  createOrder,
  getOrderById,
  updateOrder,
  deleteOrder,
  addStage,
} = require('../controllers/orderController');
const { createDefect } = require('../controllers/defectController');
const { createDelayEvent, listOrderDelays } = require('../controllers/delayController');
const { auth } = require('../middleware/auth');
const { allowRoles } = require('../middleware/roles');
const { validate } = require('../middleware/validate');
const { uploadEvidence } = require('../middleware/upload');
const {
  createOrderSchema,
  updateOrderSchema,
  addStageSchema,
} = require('../validators/orderValidator');
const { createDefectSchema } = require('../validators/defectValidator');
const { createDelaySchema } = require('../validators/delayValidator');

const router = express.Router();

router.use(auth);

router.get('/', listOrders);
router.post('/', allowRoles('admin', 'manager'), validate(createOrderSchema), createOrder);
router.get('/:id', getOrderById);
router.patch('/:id', allowRoles('admin', 'manager'), validate(updateOrderSchema), updateOrder);
router.delete('/:id', allowRoles('admin', 'manager'), deleteOrder);

router.post('/:id/stages', allowRoles('admin', 'manager'), validate(addStageSchema), addStage);

router.post(
  '/:id/defects',
  allowRoles('admin', 'manager', 'supervisor', 'operator'),
  uploadEvidence.single('evidence'),
  validate(createDefectSchema),
  createDefect
);

router.get('/:id/delays', listOrderDelays);
router.post(
  '/:id/delays',
  allowRoles('admin', 'manager', 'supervisor'),
  validate(createDelaySchema),
  createDelayEvent
);

module.exports = router;
