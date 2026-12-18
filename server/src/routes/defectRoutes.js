const express = require('express');
const {
  listDefects,
  updateDefect,
  removeDefectEvidence,
} = require('../controllers/defectController');
const { auth } = require('../middleware/auth');
const { allowRoles } = require('../middleware/roles');
const { validate } = require('../middleware/validate');
const { updateDefectSchema } = require('../validators/defectValidator');

const router = express.Router();

router.use(auth);

router.get('/', listDefects);
router.patch(
  '/:id',
  allowRoles('admin', 'manager', 'supervisor'),
  validate(updateDefectSchema),
  updateDefect
);
router.delete(
  '/:id/evidence',
  allowRoles('admin', 'manager', 'supervisor'),
  removeDefectEvidence
);

module.exports = router;
