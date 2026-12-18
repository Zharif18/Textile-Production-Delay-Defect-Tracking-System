const express = require('express');
const { getDashboardSummary, getProductionReport } = require('../controllers/analyticsController');
const { auth } = require('../middleware/auth');
const { allowRoles } = require('../middleware/roles');

const router = express.Router();

router.use(auth, allowRoles('admin', 'manager'));

router.get('/analytics/summary', getDashboardSummary);
router.get('/reports/production', getProductionReport);

module.exports = router;
