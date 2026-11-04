const test = require('node:test');
const assert = require('node:assert/strict');
const {
  MAX_FAILED_LOGINS,
  LOCKOUT_MS,
  lockoutStatus,
  nextFailedLoginState,
  clearedLockState,
  lockoutError
} = require('./utils/accountLockout');

test('is unlocked when lockUntil is missing or in the past', () => {
  assert.equal(lockoutStatus({}).locked, false);
  assert.equal(lockoutStatus({ lockUntil: new Date(Date.now() - 1000) }).locked, false);
});

test('is locked while lockUntil is in the future', () => {
  const now = Date.UTC(2026, 0, 1, 12, 0, 0);
  const status = lockoutStatus({ lockUntil: new Date(now + 90 * 1000) }, now);
  assert.equal(status.locked, true);
  assert.equal(status.retryAfterSeconds, 90);
});

test('locks the account on the fifth failed attempt', () => {
  const now = Date.UTC(2026, 0, 1, 12, 0, 0);
  assert.deepEqual(nextFailedLoginState(3, now), { failedLoginAttempts: 4, lockUntil: null });

  const locked = nextFailedLoginState(4, now);
  assert.equal(locked.failedLoginAttempts, 0);
  assert.equal(locked.lockUntil.getTime(), now + LOCKOUT_MS);
  assert.equal(MAX_FAILED_LOGINS, 5);
});

test('successful login clears the counter and the lock', () => {
  assert.deepEqual(clearedLockState(), { failedLoginAttempts: 0, lockUntil: null });
});

test('lockout message says how long to wait', () => {
  assert.equal(lockoutError(30), 'Account temporarily locked. Try again in 1 minute.');
  assert.equal(lockoutError(120), 'Account temporarily locked. Try again in 2 minutes.');
});
