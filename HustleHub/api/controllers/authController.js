const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/User');
const { logEvent } = require('../utils/logger');
const {
  lockoutStatus,
  nextFailedLoginState,
  clearedLockState,
  lockoutError
} = require('../utils/accountLockout');
const {
  issueRefreshToken,
  inspectPresentedRefresh,
  clearedRefreshState,
  refreshReuseError
} = require('../utils/refreshTokens');

const SALT_ROUNDS = 10;

function signAccessToken(user) {
  // Payload is only id and role so a stolen token does not expose name/email.
  return jwt.sign(
    { id: user._id.toString(), role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '1h' }
  );
}

// Admin is deliberately absent: admin accounts are seeded directly, never self-registered.
const SELF_REGISTER_ROLES = ['client', 'freelancer'];

const register = async (req, res) => {
  const { name, email, password, role } = req.body || {};

  if (!name || !email || !password) {
    throw new Error('Name, email and password are required');
  }

  const assignedRole = role || 'client';
  if (!SELF_REGISTER_ROLES.includes(assignedRole)) {
    throw new Error('Role must be either client or freelancer');
  }

  const normalizedEmail = email.toLowerCase();

  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    throw new Error('Email already registered');
  }

  // Hash so a dump of the user store cannot reveal plaintext passwords.
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  // The unique index still rejects a duplicate if two registrations race past findOne.
  const user = await User.create({ name, email: normalizedEmail, passwordHash, role: assignedRole }).catch((err) => {
    if (err.code === 11000) {
      throw new Error('Email already registered');
    }
    throw err;
  });

  // Never return passwordHash — the client has no need for the stored hash.
  res.status(201).json({
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role
  });
};

const login = async (req, res) => {
  const { email, password } = req.body || {};

  if (!email || !password) {
    throw new Error('Email and password are required');
  }

  const normalizedEmail = email.toLowerCase();
  const user = await User.findOne({ email: normalizedEmail });
  if (!user) {
    logEvent('login.failure', { reason: 'unknown_account' });
    throw new Error('Invalid email or password');
  }

  const lock = lockoutStatus(user);
  if (lock.locked) {
    logEvent('login.locked', { userId: user._id.toString() });
    throw new Error(lockoutError(lock.retryAfterSeconds));
  }

  const match = await bcrypt.compare(password, user.passwordHash);
  if (!match) {
    const next = nextFailedLoginState(user.failedLoginAttempts);
    user.failedLoginAttempts = next.failedLoginAttempts;
    user.lockUntil = next.lockUntil;
    await user.save();
    if (next.lockUntil) {
      logEvent('login.locked', { userId: user._id.toString() });
      throw new Error(lockoutError(Math.ceil((next.lockUntil.getTime() - Date.now()) / 1000)));
    }
    logEvent('login.failure', { reason: 'bad_password' });
    throw new Error('Invalid email or password');
  }

  Object.assign(user, clearedLockState());

  if (!process.env.JWT_SECRET) {
    throw new Error('JWT secret is not configured');
  }

  const accessToken = signAccessToken(user);
  const refresh = issueRefreshToken();
  user.refreshTokenHash = refresh.hash;
  user.refreshTokenFamily = refresh.family;
  user.refreshTokenExpiresAt = refresh.expiresAt;
  await user.save();

  logEvent('login.success', { userId: user._id.toString() });
  res.status(200).json({ token: accessToken, refreshToken: refresh.token });
};

const refresh = async (req, res) => {
  const { refreshToken } = req.body || {};
  if (!refreshToken) {
    throw new Error('Refresh token is required');
  }

  const parsedFamily = String(refreshToken).split('.')[0];
  const user = parsedFamily ? await User.findOne({ refreshTokenFamily: parsedFamily }) : null;
  const check = inspectPresentedRefresh(user, refreshToken);

  if (!check.ok && check.reason === 'reuse' && user) {
    Object.assign(user, clearedRefreshState());
    await user.save();
    logEvent('refresh.reuse', { userId: user._id.toString() });
    throw new Error(refreshReuseError());
  }
  if (!check.ok || !user) {
    throw new Error('Invalid or expired refresh token');
  }

  if (!process.env.JWT_SECRET) {
    throw new Error('JWT secret is not configured');
  }

  const next = issueRefreshToken(Date.now(), check.family);
  user.refreshTokenHash = next.hash;
  user.refreshTokenFamily = next.family;
  user.refreshTokenExpiresAt = next.expiresAt;
  await user.save();

  logEvent('refresh.rotated', { userId: user._id.toString() });
  res.status(200).json({ token: signAccessToken(user), refreshToken: next.token });
};

const logout = async (req, res) => {
  const user = mongoose.isObjectIdOrHexString(req.user.id) ? await User.findById(req.user.id) : null;
  if (user) {
    Object.assign(user, clearedRefreshState());
    await user.save();
    logEvent('logout', { userId: user._id.toString() });
  }
  res.status(200).json({ ok: true });
};

const getMe = async (req, res) => {
  // Tokens issued before the move to MongoDB carry numeric ids; treat them as unknown
  // users instead of letting a CastError message reach the client.
  const user = mongoose.isObjectIdOrHexString(req.user.id) ? await User.findById(req.user.id) : null;
  if (!user) {
    throw new Error('User not found');
  }

  res.status(200).json({
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role
  });
};

module.exports = { register, login, refresh, logout, getMe };
