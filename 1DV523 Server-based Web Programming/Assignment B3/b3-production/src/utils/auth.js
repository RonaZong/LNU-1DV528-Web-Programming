import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const deriveKey = promisify(scrypt);
const scryptOptions = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const cookieName = 'b3_session';
const sessionLifetime = 8 * 60 * 60 * 1000;
const attemptWindow = 60 * 1000;

export async function hashBoardPassword(password) {
  if (password.length < 12 || password.length > 1024) {
    throw new Error('Use a board password between 12 and 1024 characters.');
  }
  const salt = randomBytes(16);
  const digest = await deriveKey(password, salt, 64, scryptOptions);
  return salt.toString('hex') + ':' + digest.toString('hex');
}

export function createBoardAuth(env) {
  const { BOARD_USERNAME: username, BOARD_PASSWORD_HASH: passwordHash } = env;
  const production = env.NODE_ENV === 'production';
  const enabled = production || Boolean(username || passwordHash);
  const hashParts = /^([a-f0-9]{32}):([a-f0-9]{128})$/.exec(passwordHash || '');
  if (enabled && (!username?.trim() || !hashParts)) {
    throw new Error('Set BOARD_USERNAME and a valid BOARD_PASSWORD_HASH before starting B3.');
  }
  const salt = hashParts && Buffer.from(hashParts[1], 'hex');
  const expected = hashParts && Buffer.from(hashParts[2], 'hex');
  const originScheme = production ? 'https://' : 'http://';
  const cookieOptions = { httpOnly: true, secure: production, sameSite: 'lax', path: '/' };
  const sessions = new Map();
  const attempts = new Map();
  let passwordsInProgress = 0;

  function isSameOrigin(request) {
    const { host, origin } = request.headers;
    return typeof host === 'string' && origin === originScheme + host;
  }

  function getSession(request) {
    const cookie = request.headers.cookie?.split(';').map((part) => part.trim())
      .find((part) => part.startsWith(cookieName + '='));
    const token = cookie?.slice(cookieName.length + 1);
    const session = sessions.get(token);
    if (session?.expiresAt > Date.now()) return session;
  }

  function revoke(session) {
    clearTimeout(session.timer);
    sessions.delete(session.token);
    for (const socket of session.sockets) socket.close(1008, 'Sign in required');
  }

  function createSession() {
    const token = randomBytes(32).toString('hex');
    const session = { token, expiresAt: Date.now() + sessionLifetime, sockets: new Set() };
    session.timer = setTimeout(() => revoke(session), sessionLifetime).unref();
    sessions.set(token, session);
    return session;
  }

  function rateLimited(ip) {
    let bucket = attempts.get(ip);
    if (!bucket) {
      if (attempts.size >= 1024) return true;
      bucket = { count: 0 };
      bucket.timer = setTimeout(() => attempts.delete(ip), attemptWindow).unref();
      attempts.set(ip, bucket);
    }

    if (bucket.count >= 8) return true;
    bucket.count++;
    return false;
  }

  function showLogin(request, response) {
    response.set('Cache-Control', 'no-store');
    if (!enabled || getSession(request)) return response.redirect(303, '/');
    return response.render('login', { error: null });
  }

  async function signIn(request, response) {
    response.set('Cache-Control', 'no-store');
    if (!enabled) return response.redirect(303, '/');
    if (!isSameOrigin(request)) return response.sendStatus(403);
    if (passwordsInProgress >= 4 || rateLimited(request.ip)) {
      return response.status(429).render('login', { error: 'Too many attempts. Try again in a minute.' });
    }

    const { username: suppliedUser, password } = request.body ?? {};
    if (typeof password === 'string' && password.length <= 1024) {
      passwordsInProgress++;
      let verified;
      try {
        const digest = await deriveKey(password, salt, 64, scryptOptions);
        verified = timingSafeEqual(digest, expected) && suppliedUser === username;
      } finally {
        passwordsInProgress--;
      }

      if (verified) {
        const oldSession = getSession(request);
        if (oldSession) revoke(oldSession);
        if (sessions.size >= 256) return response.sendStatus(503);
        clearTimeout(attempts.get(request.ip)?.timer);
        attempts.delete(request.ip);
        response.cookie(cookieName, createSession().token, { ...cookieOptions, maxAge: sessionLifetime });
        return response.redirect(303, '/');
      }
    }
    return response.status(401).render('login', { error: 'Incorrect username or password.' });
  }

  function signOut(request, response) {
    response.set('Cache-Control', 'no-store');
    if (!enabled) return response.redirect(303, '/');
    if (!isSameOrigin(request)) return response.sendStatus(403);
    const session = getSession(request);
    if (session) revoke(session);
    response.clearCookie(cookieName, cookieOptions);
    return response.redirect(303, '/login');
  }

  function requireLogin(request, response, next) {
    if (!enabled) return next();
    response.set('Cache-Control', 'no-store');
    if (getSession(request)) return next();
    if (request.path.startsWith('/api/')) return response.status(401).json({ error: 'Sign in required' });
    return response.redirect(303, '/login');
  }

  function authorizeUpgrade(request) {
    if (!enabled) return { allowed: true };
    const session = isSameOrigin(request) && getSession(request);
    return session ? { allowed: true, session } : { allowed: false };
  }

  return { enabled, isSameOrigin, showLogin, signIn, signOut, requireLogin, authorizeUpgrade };
}
