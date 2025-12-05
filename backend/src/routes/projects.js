const express = require('express');
const { authMiddleware, requireRole, forbidSuperAdmin } = require('../middleware/auth');
const projectsController = require('../controllers/projectsController');

const router = express.Router();

router.use(authMiddleware);
router.use(forbidSuperAdmin);

router.get('/', projectsController.listProjects);

router.post('/', requireRole(['ADMIN']), projectsController.createProject);

module.exports = router;
