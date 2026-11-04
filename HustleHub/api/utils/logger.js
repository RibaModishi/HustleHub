const REDACTED_KEYS = /password|passwd|token|authorization|jwt|secret|mongo_uri|connectionstring|cookie/i;

function sanitize(value, key) {
  if (key && REDACTED_KEYS.test(key)) {
    return '[redacted]';
  }
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const cleaned = {};
    for (const [nextKey, nextValue] of Object.entries(value)) {
      cleaned[nextKey] = sanitize(nextValue, nextKey);
    }
    return cleaned;
  }
  return value;
}

function getLokiConfig(env = process.env) {
  const url = String(env.GRAFANA_LOKI_URL || '').trim();
  const user = String(env.GRAFANA_LOKI_USER || '').trim();
  const token = String(env.GRAFANA_LOKI_TOKEN || '').trim();
  if (!url || !user || !token) {
    return null;
  }
  return { url, user, token };
}

function nanosTimestamp(isoTs) {
  const millis = Date.parse(isoTs);
  const safeMillis = Number.isNaN(millis) ? Date.now() : millis;
  return `${BigInt(safeMillis) * 1000000n}`;
}

function buildLokiPayload(entry) {
  return {
    streams: [
      {
        stream: {
          app: 'hustlehub-api',
          type: String(entry.type || 'unknown')
        },
        values: [[nanosTimestamp(entry.ts), JSON.stringify(entry)]]
      }
    ]
  };
}

function sendToLoki(entry, options = {}) {
  const config = getLokiConfig(options.env || process.env);
  const fetchFn = options.fetchFn || globalThis.fetch;
  if (!config || typeof fetchFn !== 'function') {
    return Promise.resolve(false);
  }

  const authorization = `Basic ${Buffer.from(`${config.user}:${config.token}`).toString('base64')}`;

  return fetchFn(config.url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: authorization
    },
    body: JSON.stringify(buildLokiPayload(entry))
  })
    .then((response) => Boolean(response && response.ok))
    .catch(() => false);
}

// One JSON line per event so logs are easy to grep and safe to paste as evidence.
// Optional Grafana Loki push is fire-and-forget and never throws to the caller.
function logEvent(type, details = {}, options = {}) {
  const entry = {
    ts: new Date().toISOString(),
    type,
    ...sanitize(details)
  };
  console.log(JSON.stringify(entry));
  return sendToLoki(entry, options);
}

module.exports = { logEvent, sanitize, getLokiConfig, buildLokiPayload, sendToLoki };
