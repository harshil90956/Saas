const express = require('express');
const { authMiddleware, requireRole } = require('../middleware/auth');
const tenantsController = require('../controllers/tenantsController');

const router = express.Router();

router.use(authMiddleware);

router.get('/', requireRole(['SUPER_ADMIN']), tenantsController.listTenants);

router.post('/', requireRole(['SUPER_ADMIN']), tenantsController.createTenant);

router.post('/onboard', requireRole(['SUPER_ADMIN']), tenantsController.onboardTenant);

module.exports = router;
