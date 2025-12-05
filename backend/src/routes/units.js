const express = require('express');
const { authMiddleware, requireRole, forbidSuperAdmin } = require('../middleware/auth');
const unitsController = require('../controllers/unitsController');

const router = express.Router();

router.use(authMiddleware);
router.use(forbidSuperAdmin);

router.get('/', unitsController.listUnits);

router.post('/', requireRole(['ADMIN', 'MANAGER']), unitsController.createUnit);

module.exports = router;
