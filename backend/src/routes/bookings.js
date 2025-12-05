const express = require('express');
const { authMiddleware, forbidSuperAdmin, requireRole } = require('../middleware/auth');
const bookingsController = require('../controllers/bookingsController');

const router = express.Router();

router.use(authMiddleware);
router.use(forbidSuperAdmin);

router.get('/', bookingsController.listBookings);

router.get('/my', requireRole(['AGENT']), bookingsController.listMyBookings);

router.post('/', bookingsController.createBooking);

router.patch('/:id/status', requireRole(['ADMIN', 'MANAGER']), bookingsController.updateBookingStatus);

module.exports = router;
