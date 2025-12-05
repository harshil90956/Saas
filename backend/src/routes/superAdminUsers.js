const express = require('express');
const { authMiddleware, requireRole } = require('../middleware/auth');
const superAdminUsersController = require('../controllers/superAdminUsersController');

const router = express.Router();

router.use(authMiddleware);
router.use(requireRole(['SUPER_ADMIN']));

router.get('/', superAdminUsersController.listSuperAdminUsers);

router.post('/', superAdminUsersController.createSuperAdminUser);

router.put('/:id', superAdminUsersController.updateSuperAdminUser);

router.delete('/:id', superAdminUsersController.deleteSuperAdminUser);

module.exports = router;
