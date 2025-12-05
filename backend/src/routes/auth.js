const express = require('express');
const { authMiddleware } = require('../middleware/auth');
const authController = require('../controllers/authController');

const router = express.Router();

router.post('/otp/request', authController.requestOtp);

// Return currently authenticated user based on access token
router.get('/me', authMiddleware, authController.getMe);

router.post('/otp/verify', authController.verifyOtp);

module.exports = router;
