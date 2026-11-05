const test = require('node:test');
const assert = require('node:assert/strict');
const {
  hashRefreshToken,
  issueRefreshToken,
  parseRefreshToken,
  inspectPresentedRefresh,
  clearedRefreshState,
  refreshReuseError
} = require('./utils/refreshTokens');

test('issues a two-part token and hashes the full value', () => {
  const issued = issueRefreshToken(1_700_000_000_000);
  const parsed = parseRefreshToken(issued.token);
  assert.ok(parsed);
  assert.equal(parsed.family, issued.family);
  assert.equal(issued.hash, hashRefreshToken(issued.token));
  assert.equal(issued.expiresAt.getTime(), 1_700_000_000_000 + 7 * 24 * 60 * 60 * 1000);
});

test('rejects malformed refresh tokens', () => {
  assert.equal(parseRefreshToken(''), null);
  assert.equal(parseRefreshToken('noperiod'), null);
  assert.equal(parseRefreshToken('short.x'), null);
});

test('accepts the current token for the stored family', () => {
  const issued = issueRefreshToken();
  const user = {
    refreshTokenFamily: issued.family,
    refreshTokenHash: issued.hash,
    refreshTokenExpiresAt: issued.expiresAt
  };
  const check = inspectPresentedRefresh(user, issued.token);
  assert.equal(check.ok, true);
  assert.equal(check.family, issued.family);
});

test('flags an old token in the same family as reuse', () => {
  const first = issueRefreshToken();
  const rotated = issueRefreshToken(Date.now(), first.family);
  const user = {
    refreshTokenFamily: first.family,
    refreshTokenHash: rotated.hash,
    refreshTokenExpiresAt: rotated.expiresAt
  };
  const check = inspectPresentedRefresh(user, first.token);
  assert.equal(check.ok, false);
  assert.equal(check.reason, 'reuse');
  assert.match(refreshReuseError(), /reused/i);
});

test('treats an expired refresh token as expired, not reuse', () => {
  const issued = issueRefreshToken();
  const user = {
    refreshTokenFamily: issued.family,
    refreshTokenHash: issued.hash,
    refreshTokenExpiresAt: new Date(Date.now() - 1000)
  };
  const check = inspectPresentedRefresh(user, issued.token);
  assert.equal(check.ok, false);
  assert.equal(check.reason, 'expired');
});

test('cleared refresh state drops the stored hash', () => {
  assert.deepEqual(clearedRefreshState(), {
    refreshTokenHash: null,
    refreshTokenFamily: null,
    refreshTokenExpiresAt: null
  });
});
