const { loadFirebaseAdmin } = require('./firebase-admin-client.cjs');
const { createAdminAuth, AccessError } = require('./admin-auth.cjs');
const { createAdminTV } = require('./admin-tv.cjs');

let services;
let tvService;

async function backend() {
  if (services) return services;
  try {
    const { db, auth } = await loadFirebaseAdmin('meflix-console');
    if (services) return services;
    tvService = createAdminTV(db);
    const ref = db.doc('app_config/security');
    const store = {
      read: async () => {
        const snap = await ref.get();
        return snap.exists ? snap.data() : null;
      },
      transaction: callback =>
        db.runTransaction(async tx => {
          const snap = await tx.get(ref);
          const result = await callback(snap.exists ? snap.data() : null);
          tx.set(ref, result);
          return result;
        }),
      issueToken: (uid, claims) => auth.createCustomToken(uid, claims),
      verifyToken: token => auth.verifyIdToken(token, true),
      revokeTokens: uid => auth.revokeRefreshTokens(uid),
    };
    services = createAdminAuth(store, { initialPin: process.env.MEFLIX_ADMIN_INITIAL_PIN });
    return services;
  } catch {
    throw new AccessError(503, 'Firebase server credentials are unavailable. Check .env.local or the server environment, then restart the server.');
  }
}

async function jsonBody(req) {
  let body = req.body;
  if (body === undefined) {
    let bytes = 0, text = '';
    for await (const chunk of req) {
      bytes += chunk.length;
      if (bytes > 2048) throw new AccessError(413, 'Request is too large.');
      text += chunk;
    }
    body = text;
  }
  if (Buffer.isBuffer(body)) body = body.toString('utf8');
  if (typeof body === 'string') {
    if (Buffer.byteLength(body) > 2048) throw new AccessError(413, 'Request is too large.');
    try {
      body = JSON.parse(body);
    } catch {
      throw new AccessError(400, 'Invalid request.');
    }
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new AccessError(400, 'Invalid request.');
  if (Buffer.byteLength(JSON.stringify(body)) > 2048) throw new AccessError(413, 'Request is too large.');
  return body;
}

function isLocalDevRequest(req) {
  if (process.env.VERCEL === '1' || process.env.VERCEL_ENV) return false;
  if (process.env.NODE_ENV === 'production') return false;
  if (req.headers['x-forwarded-for']) return false;
  const hostHeader = String(req.headers['x-forwarded-host'] || req.headers.host || '').toLowerCase();
  const hostname = hostHeader.startsWith('[')
    ? hostHeader.slice(0, hostHeader.indexOf(']') + 1)
    : hostHeader.split(':')[0];
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
}

async function handleAdmin(req, res) {
  const urlObj = new URL(req.url, 'http://localhost');
  const pathname = urlObj.pathname;
  if (!pathname.startsWith('/api/admin/')) return false;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  let action = req.query?.action;
  if (!action || action === '[action]') {
    action = pathname.split('/').filter(Boolean).pop();
  }

  try {
    const readOnly = ['session', 'tv-sessions'].includes(action);
    const allowed = readOnly ? 'GET' : 'POST';
    if (!['login', 'pin', 'session', 'tv-sessions', 'unpair-tv'].includes(action)) throw new AccessError(404, 'Not found.');
    if (req.method !== allowed) {
      res.setHeader('Allow', allowed);
      throw new AccessError(405, 'Method not allowed.');
    }
    const origin = req.headers.origin;
    if (origin) {
      let host;
      try {
        host = new URL(origin).host;
      } catch {
        throw new AccessError(403, 'Origin denied.');
      }
      const requestHost = req.headers['x-forwarded-host'] || req.headers.host;
      if (!requestHost || host !== requestHost) throw new AccessError(403, 'Origin denied.');
    }
    const token = (req.headers.authorization || '').replace(/^Bearer /, '');
    if (action !== 'login' && !token) throw new AccessError(401, 'Enter your PIN to continue.');
    if (!readOnly && !String(req.headers['content-type'] || '').startsWith('application/json')) {
      throw new AccessError(415, 'Send a JSON request.');
    }
    const body = readOnly ? {} : await jsonBody(req);
    const service = await backend();
    if (action === 'tv-sessions' || action === 'unpair-tv') await service.session(token);
    const pinText = typeof body.pin === 'string' ? body.pin.trim().toLowerCase() : '';
    const wantsDevBypass =
      body.devBypass === true || pinText === 'dev' || pinText === 'dev local';
    const data =
      action === 'login'
        ? wantsDevBypass && isLocalDevRequest(req)
          ? await service.devBypassLogin()
          : await service.login(body.pin)
        : action === 'pin'
          ? await service.changePin(token, body.currentPin, body.newPin)
          : action === 'tv-sessions' ? await tvService.list()
          : action === 'unpair-tv' ? await tvService.unpair(body)
          : await service.session(token);
    res.statusCode = 200;
    res.end(JSON.stringify(data));
  } catch (error) {
    const status = error.status || ((error.code || '').startsWith('auth/') ? 401 : 503);
    res.statusCode = status;
    const msg = error.status
      ? error.message
      : status === 401
        ? 'Console session expired. Enter your PIN again.'
        : 'Admin service is unavailable. Check the Firebase server configuration.';
    res.end(JSON.stringify({ error: msg }));
  }
  return true;
}

module.exports = { handleAdmin, jsonBody };
