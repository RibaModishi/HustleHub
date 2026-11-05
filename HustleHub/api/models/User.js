const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true
    },
    // unique + lowercase blocks duplicate accounts that differ only by letter case.
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true
    },
    // Only the bcrypt hash is stored; plaintext passwords never reach the database.
    passwordHash: {
      type: String,
      required: true
    },
    // Enum stops arbitrary role values from being saved and bypassing access checks.
    role: {
      type: String,
      enum: ['client', 'freelancer', 'admin'],
      default: 'client',
      required: true
    },
    // Account-level lockout after repeated failed passwords (see utils/accountLockout.js).
    failedLoginAttempts: {
      type: Number,
      default: 0,
      min: 0
    },
    lockUntil: {
      type: Date,
      default: null
    },
    // Hashed rotating refresh token. The plaintext value is returned once on login/refresh.
    refreshTokenHash: {
      type: String,
      default: null
    },
    refreshTokenFamily: {
      type: String,
      default: null
    },
    refreshTokenExpiresAt: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
);

userSchema.index({ refreshTokenFamily: 1 }, { sparse: true });

module.exports = mongoose.model('User', userSchema);
