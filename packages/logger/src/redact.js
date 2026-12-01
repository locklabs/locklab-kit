export const SENSITIVE_KEY_PATTERN = /^(password|passphrase|passwd|secret|client_?secret|cookie_?secret|token|access_?token|refresh_?token|id_?token|session_?token|api_?key|overseerr_?api_?key|seerr_?api_?key|sonarr_?api_?key|tmdb_?api_?key|tvdb_?api_?key|authorization|cookie|set-cookie|x-api-key|x-plex-token|x-mal-client-id|private_?key|jwk)$/i;

export const PINO_REDACT_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'res.headers["set-cookie"]',
  '*.password',
  '*.passphrase',
  '*.secret',
  '*.clientSecret',
  '*.token',
  '*.accessToken',
  '*.refreshToken',
  '*.access_token',
  '*.refresh_token',
  '*.apiKey',
  '*.api_key',
  '*.xApiKey',
  '*.X-Plex-Token',
  '*.plexToken',
  '*.cookie',
  'meta.password',
  'meta.token',
  'meta.apiKey',
  'meta.api_key',
  'meta.secret',
  'meta.authorization',
  'meta.cookie'
];

export function serializeError(err) {
  if (!err || typeof err !== 'object') return null;
  const serialized = {
    name: err.name || 'Error',
    message: err.message || String(err)
  };
  if (err.code !== undefined && err.code !== null) serialized.code = String(err.code);
  if (err.status !== undefined && err.status !== null) serialized.status = Number(err.status);
  if (typeof err.stack === 'string') serialized.stack = err.stack;
  if (err.cause && err.cause !== err) {
    serialized.cause = err.cause instanceof Error ? serializeError(err.cause) : String(err.cause);
  }
  return serialized;
}

export function sanitizeAndRedact(value, depth = 0, seen = new WeakSet()) {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return value;
  if (value instanceof Date) return value.toISOString();
  if (value instanceof Error) return serializeError(value);
  if (depth > 8) return '[Truncated]';

  if (typeof value !== 'object') return String(value);
  if (seen.has(value)) return '[Circular]';
  seen.add(value);

  if (Array.isArray(value)) {
    return value.slice(0, 100).map(item => sanitizeAndRedact(item, depth + 1, seen));
  }

  const out = {};
  for (const [k, v] of Object.entries(value)) {
    if (SENSITIVE_KEY_PATTERN.test(k)) {
      out[k] = '[REDACTED]';
    } else if (v instanceof Error) {
      out[k] = serializeError(v);
    } else {
      out[k] = sanitizeAndRedact(v, depth + 1, seen);
    }
  }
  return out;
}
