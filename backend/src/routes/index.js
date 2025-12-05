const express = require('express');

const authRoutes = require('./auth');
const tenantRoutes = require('./tenants');
const userRoutes = require('./users');
const leadRoutes = require('./leads');
const projectRoutes = require('./projects');
const unitRoutes = require('./units');
const bookingRoutes = require('./bookings');
const superAdminUsersRoutes = require('./superAdminUsers');
const auditLogsRoutes = require('./auditLogs');

const router = express.Router();

router.use('/auth', authRoutes);
router.use('/tenants', tenantRoutes);
router.use('/users', userRoutes);
router.use('/leads', leadRoutes);
router.use('/projects', projectRoutes);
router.use('/units', unitRoutes);
router.use('/bookings', bookingRoutes);
router.use('/super-admin/users', superAdminUsersRoutes);
router.use('/audit-logs', auditLogsRoutes);

module.exports = router;
