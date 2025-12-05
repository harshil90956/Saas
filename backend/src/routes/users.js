const express = require('express');
const { authMiddleware, requireRole, forbidSuperAdmin } = require('../middleware/auth');
const usersController = require('../controllers/usersController');

const router = express.Router();

router.use(authMiddleware);
router.use(forbidSuperAdmin);

router.get('/', usersController.listUsers);

router.post('/', requireRole(['ADMIN']), usersController.createUser);

router.put('/:id', usersController.updateUser);

router.delete('/:id', usersController.deleteUser);

module.exports = router;
