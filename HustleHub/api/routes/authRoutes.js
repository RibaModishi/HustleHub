const express = require('express');
const { register, login, refresh, logout, getMe } = require('../controllers/authController');
const verifyToken = require('../middleware/verifyToken');
const { loginLimiter, registerLimiter } = require('../middleware/rateLimiters');
const { validateRegister, validateLogin, validateRefresh } = require('../middleware/validation');

const router = express.Router();

// Limiters run before validation, so a request rejected as junk still counts as an attempt
// and an attacker can't get unlimited tries by sending malformed bodies.
router.post('/register', registerLimiter, validateRegister, register);
router.post('/login', loginLimiter, validateLogin, login);
router.post('/refresh', loginLimiter, validateRefresh, refresh);
router.post('/logout', verifyToken, logout);
router.get('/me', verifyToken, getMe);

module.exports = router;
