const express = require('express');
const { authMiddleware, requireRole } = require('../middleware/auth');
const auditLogsController = require('../controllers/auditLogsController');

const router = express.Router();

router.use(authMiddleware);
router.use(requireRole(['SUPER_ADMIN']));

router.get('/', auditLogsController.listAuditLogs);

module.exports = router;
