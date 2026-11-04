// Account-level lockout sits on top of the per-IP loginLimiter.
// Five failed passwords on the same account lock it for 15 minutes, even if the
// attacker switches networks. Successful login (or expiry) clears the lock.
const MAX_FAILED_LOGINS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;

function lockoutStatus(user, now = Date.now()) {
  const until = user && user.lockUntil ? new Date(user.lockUntil).getTime() : 0;
  if (until > now) {
    return { locked: true, retryAfterSeconds: Math.max(1, Math.ceil((until - now) / 1000)) };
  }
  return { locked: false, retryAfterSeconds: 0 };
}

function nextFailedLoginState(failedLoginAttempts, now = Date.now()) {
  const attempts = (Number(failedLoginAttempts) || 0) + 1;
  if (attempts >= MAX_FAILED_LOGINS) {
    return { failedLoginAttempts: 0, lockUntil: new Date(now + LOCKOUT_MS) };
  }
  return { failedLoginAttempts: attempts, lockUntil: null };
}

function clearedLockState() {
  return { failedLoginAttempts: 0, lockUntil: null };
}

function lockoutError(retryAfterSeconds) {
  const minutes = Math.max(1, Math.ceil(retryAfterSeconds / 60));
  return `Account temporarily locked. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`;
}

module.exports = {
  MAX_FAILED_LOGINS,
  LOCKOUT_MS,
  lockoutStatus,
  nextFailedLoginState,
  clearedLockState,
  lockoutError
};
