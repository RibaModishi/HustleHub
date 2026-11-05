const crypto = require('crypto');

// Refresh tokens are random, stored only as SHA-256 hashes, and rotated on each use.
// Presenting an already-rotated token for the same family is treated as reuse (theft).
const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function hashRefreshToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

function hashesEqual(left, right) {
  if (!left || !right) return false;
  const a = Buffer.from(String(left));
  const b = Buffer.from(String(right));
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function issueRefreshToken(now = Date.now(), family) {
  const nextFamily = family || crypto.randomBytes(16).toString('hex');
  const secret = crypto.randomBytes(32).toString('hex');
  const token = `${nextFamily}.${secret}`;
  return {
    token,
    family: nextFamily,
    hash: hashRefreshToken(token),
    expiresAt: new Date(now + REFRESH_TTL_MS)
  };
}

function parseRefreshToken(token) {
  if (typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2 || parts[0].length < 8 || parts[1].length < 16) return null;
  return { family: parts[0], secret: parts[1] };
}

function inspectPresentedRefresh(user, presentedToken, now = Date.now()) {
  const parsed = parseRefreshToken(presentedToken);
  if (!parsed) return { ok: false, reason: 'invalid' };
  if (!user || user.refreshTokenFamily !== parsed.family) return { ok: false, reason: 'unknown' };
  const expires = user.refreshTokenExpiresAt ? new Date(user.refreshTokenExpiresAt).getTime() : 0;
  if (!expires || expires <= now) return { ok: false, reason: 'expired' };
  if (!hashesEqual(user.refreshTokenHash, hashRefreshToken(presentedToken))) {
    return { ok: false, reason: 'reuse' };
  }
  return { ok: true, family: parsed.family };
}

function clearedRefreshState() {
  return {
    refreshTokenHash: null,
    refreshTokenFamily: null,
    refreshTokenExpiresAt: null
  };
}

function refreshReuseError() {
  return 'Refresh token reused; sign in again';
}

module.exports = {
  REFRESH_TTL_MS,
  hashRefreshToken,
  hashesEqual,
  issueRefreshToken,
  parseRefreshToken,
  inspectPresentedRefresh,
  clearedRefreshState,
  refreshReuseError
};
