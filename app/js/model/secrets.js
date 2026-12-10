// API keys and other secrets never go into exports, backups or the operation log. This is the one filter for that:
// keys whose name says "secret" are dropped, and string values that look like a key are blanked. No DOM.
// Ideaspace stores no secrets today; this is the guard for when a feature needs one (it must live in settings only).
const SECRET_NAME = /^(api[-_]?key|apikey|access[-_]?token|refresh[-_]?token|token|secret|client[-_]?secret|password|passwd|authorization|auth|bearer|private[-_]?key)$/i;
const SECRET_VALUE = [
  /^sk-[A-Za-z0-9_-]{16,}$/,            // OpenAI / Anthropic style
  /^sk-ant-[A-Za-z0-9_-]{16,}$/,
  /^gh[pousr]_[A-Za-z0-9]{20,}$/,       // GitHub
  /^xox[abprs]-[A-Za-z0-9-]{10,}$/,     // Slack
  /^AIza[0-9A-Za-z_-]{30,}$/,           // Google
  /^AKIA[0-9A-Z]{16}$/,                 // AWS access key id
  /^Bearer\s+\S{16,}$/i,
  /^-----BEGIN [A-Z ]*PRIVATE KEY-----/,
];
export const REDACTED = '[removed]';
export const isSecretName = k => typeof k === 'string' && SECRET_NAME.test(k);
export const looksSecret = v => typeof v === 'string' && v.length <= 10000 && SECRET_VALUE.some(r => r.test(v.trim()));

/** A copy of `v` with secret-named keys removed and secret-looking strings replaced. Plain JSON in, plain JSON out. */
export function stripSecrets(v, depth = 0) {
  if (typeof v === 'string') return looksSecret(v) ? REDACTED : v;
  if (v === null || typeof v !== 'object' || depth > 40) return v;
  if (Array.isArray(v)) return v.map(x => stripSecrets(x, depth + 1));
  if (typeof Blob !== 'undefined' && v instanceof Blob) return v;
  const o = {};
  for (const [k, x] of Object.entries(v)) { if (isSecretName(k)) continue; o[k] = stripSecrets(x, depth + 1); }
  return o;
}
/** True if anything secret is still in `v` (used by tests and as a last check before writing a file). */
export function hasSecrets(v, depth = 0) {
  if (typeof v === 'string') return looksSecret(v);
  if (v === null || typeof v !== 'object' || depth > 40) return false;
  if (Array.isArray(v)) return v.some(x => hasSecrets(x, depth + 1));
  return Object.entries(v).some(([k, x]) => isSecretName(k) || hasSecrets(x, depth + 1));
}
