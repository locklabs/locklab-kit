import crypto from 'node:crypto';
import { AsyncLocalStorage } from 'node:async_hooks';

const requestStorage = new AsyncLocalStorage();
const SAFE_REQUEST_ID_RE = /^[A-Za-z0-9_.:-]{6,64}$/;

export function getRequestContext() {
  return requestStorage.getStore() || null;
}

export function runWithRequestContext(context, fn) {
  return requestStorage.run(context, fn);
}

export function updateRequestContextActor({ userId, nickname, actor } = {}) {
  const store = requestStorage.getStore();
  if (!store) return;
  if (userId !== undefined) store.userId = userId;
  if (nickname !== undefined) store.nickname = nickname;
  if (actor !== undefined) store.actor = actor;
}

export function createRequestContextMiddleware({
  loggerService,
  skipPaths = ['/healthz', '/metrics'],
  slowThresholdMs = 2000,
  resolveActorFromReq
} = {}) {
  const skipSet = new Set(skipPaths);

  return function locklabRequestContextMiddleware(req, res, next) {
    const incomingId = typeof req.headers?.['x-request-id'] === 'string' ? req.headers['x-request-id'].trim() : '';
    const requestId = SAFE_REQUEST_ID_RE.test(incomingId) ? incomingId : crypto.randomUUID();
    const startNs = process.hrtime.bigint();

    if (typeof res.setHeader === 'function') {
      res.setHeader('X-Request-Id', requestId);
    }
    req.requestId = requestId;

    const context = {
      requestId,
      method: req.method,
      path: req.originalUrl || req.url || '/',
      userId: req.user?.id ? String(req.user.id) : null,
      nickname: req.user?.nickname || null,
      actor: null
    };

    requestStorage.run(context, () => {
      if (typeof res.on === 'function') {
        res.on('finish', () => {
          const reqPath = (req.originalUrl || req.url || '/').split('?')[0];
          const statusCode = res.statusCode || 200;
          if (skipSet.has(reqPath) && statusCode < 400) return;

          const actorInfo = typeof resolveActorFromReq === 'function'
            ? resolveActorFromReq(req)
            : {
                userId: req.user?.id ? String(req.user.id) : context.userId,
                nickname: req.user?.nickname || context.nickname
              };

          if (actorInfo?.userId) context.userId = actorInfo.userId;
          if (actorInfo?.nickname) context.nickname = actorInfo.nickname;

          const durationMs = Number((Number(process.hrtime.bigint() - startNs) / 1e6).toFixed(2));
          const level = statusCode >= 500 ? 'error' : (statusCode >= 400 || durationMs >= slowThresholdMs ? 'warn' : 'info');

          if (loggerService && typeof loggerService.log === 'function') {
            loggerService.log(level, {
              module: 'http',
              action: 'http_request',
              requestId,
              userId: context.userId,
              nickname: context.nickname,
              message: `${req.method} ${reqPath} -> ${statusCode} (${durationMs}ms)`,
              http: {
                method: req.method,
                path: reqPath,
                statusCode,
                durationMs
              }
            });
          }
        });
      }
      next();
    });
  };
}
