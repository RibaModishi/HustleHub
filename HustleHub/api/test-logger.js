const test = require('node:test');
const assert = require('node:assert/strict');
const { sanitize, logEvent, getLokiConfig } = require('./utils/logger');

const LOKI_ENV = {
  GRAFANA_LOKI_URL: 'https://logs.example.com/loki/api/v1/push',
  GRAFANA_LOKI_USER: '123456',
  GRAFANA_LOKI_TOKEN: 'glc_test_token'
};

test('redacts passwords, tokens and connection strings', () => {
  const cleaned = sanitize({
    type: 'login.failure',
    password: 'Secret1!',
    token: 'eyJhbGciOi',
    MONGO_URI: 'mongodb+srv://user:pass@cluster',
    userId: 'abc123'
  });

  assert.equal(cleaned.password, '[redacted]');
  assert.equal(cleaned.token, '[redacted]');
  assert.equal(cleaned.MONGO_URI, '[redacted]');
  assert.equal(cleaned.userId, 'abc123');
});

test('writes one JSON line with a timestamp and event type', () => {
  const lines = [];
  const original = console.log;
  console.log = (line) => lines.push(line);
  try {
    logEvent('login.success', { userId: 'u1', password: 'nope' }, { env: {} });
  } finally {
    console.log = original;
  }

  assert.equal(lines.length, 1);
  const entry = JSON.parse(lines[0]);
  assert.equal(entry.type, 'login.success');
  assert.equal(entry.userId, 'u1');
  assert.equal(entry.password, '[redacted]');
  assert.match(entry.ts, /^\d{4}-\d{2}-\d{2}T/);
});

test('skips Loki when Grafana env vars are missing', async () => {
  assert.equal(getLokiConfig({}), null);
  let called = 0;
  await logEvent('login.success', { userId: 'u1' }, {
    env: {},
    fetchFn: async () => {
      called += 1;
      return { ok: true };
    }
  });
  assert.equal(called, 0);
});

test('pushes a sanitized Loki stream when Grafana env vars are set', async () => {
  const calls = [];
  await logEvent('login.success', { userId: 'u1', password: 'nope', token: 'eyJ' }, {
    env: LOKI_ENV,
    fetchFn: async (url, options) => {
      calls.push({ url, options });
      return { ok: true };
    }
  });

  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, LOKI_ENV.GRAFANA_LOKI_URL);
  assert.equal(calls[0].options.method, 'POST');
  assert.equal(calls[0].options.headers['Content-Type'], 'application/json');
  assert.equal(
    calls[0].options.headers.Authorization,
    `Basic ${Buffer.from(`${LOKI_ENV.GRAFANA_LOKI_USER}:${LOKI_ENV.GRAFANA_LOKI_TOKEN}`).toString('base64')}`
  );

  const payload = JSON.parse(calls[0].options.body);
  assert.equal(payload.streams[0].stream.app, 'hustlehub-api');
  assert.equal(payload.streams[0].stream.type, 'login.success');
  const line = JSON.parse(payload.streams[0].values[0][1]);
  assert.equal(line.userId, 'u1');
  assert.equal(line.password, '[redacted]');
  assert.equal(line.token, '[redacted]');
  assert.doesNotMatch(calls[0].options.body, /nope|eyJ|glc_test_token/);
});

test('Loki failures do not throw from logEvent', async () => {
  const lines = [];
  const original = console.log;
  console.log = (line) => lines.push(line);
  try {
    await logEvent('error', { message: 'boom' }, {
      env: LOKI_ENV,
      fetchFn: async () => {
        throw new Error('network down');
      }
    });
  } finally {
    console.log = original;
  }

  assert.equal(lines.length, 1);
  assert.equal(JSON.parse(lines[0]).type, 'error');
});
