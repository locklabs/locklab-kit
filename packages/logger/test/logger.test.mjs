import test from 'node:test';
import assert from 'node:assert/strict';
import { Writable } from 'node:stream';
import { EventEmitter } from 'node:events';
import { createRequire } from 'node:module';
import {
  createLoggerService,
  createRequestContextMiddleware,
  attachAdminLogSocket,
  sanitizeAndRedact
} from '../dist/index.mjs';

const require = createRequire(import.meta.url);
const cjsLoggerPkg = require('../dist/index.cjs');

function createMemoryStream() {
  const lines = [];
  const stream = new Writable({
    write(chunk, _enc, cb) {
      for (const line of chunk.toString('utf8').split('\n').filter(Boolean)) {
        lines.push(JSON.parse(line));
      }
      cb();
    }
  });
  return { stream, lines };
}

test('Pino NDJSON output carries standard Loki schema and propagates requestId via AsyncLocalStorage', async () => {
  const { stream, lines } = createMemoryStream();
  const logger = createLoggerService({ service: 'gachawheel', env: 'production', destination: stream });
  const mw = createRequestContextMiddleware({ loggerService: logger });

  const req = {
    method: 'POST',
    originalUrl: '/api/rooms/ABC123/spin',
    headers: { 'x-request-id': 'req-trace-98765' },
    user: { id: 'USR1', nickname: 'Kai' }
  };
  const resHeaders = {};
  const res = Object.assign(new EventEmitter(), {
    statusCode: 200,
    setHeader(k, v) { resHeaders[k] = v; }
  });

  await new Promise(resolve => {
    mw(req, res, async () => {
      logger.logInfo({
        module: 'wheel',
        action: 'spin_started',
        message: 'Spinning wheel for room ABC123',
        details: { durationMs: 8500 }
      });
      res.emit('finish');
      resolve();
    });
  });

  assert.equal(resHeaders['X-Request-Id'], 'req-trace-98765');
  assert.equal(lines.length, 2);
  assert.equal(lines[0].service, 'gachawheel');
  assert.equal(lines[0].module, 'wheel');
  assert.equal(lines[0].requestId, 'req-trace-98765');
  assert.equal(lines[0].actor, 'Kai');
  assert.equal(lines[0].level, 'info');
  assert.equal(lines[1].action, 'http_request');
  assert.equal(lines[1].requestId, 'req-trace-98765');
  assert.equal(lines[1].http.statusCode, 200);
});

test('sanitizeAndRedact scrubs passwords, cookies, Plex tokens, and API keys from stdout, buffer, and socket events', () => {
  const { stream, lines } = createMemoryStream();
  const logger = createLoggerService({ service: 'bunkr', destination: stream });
  const emitted = [];
  logger.setIo({
    to(room) {
      assert.equal(room, 'admin:logs');
      return { emit: (ev, payload) => emitted.push({ ev, payload }) };
    }
  });

  const entry = logger.logError({
    module: 'seerr',
    action: 'upstream_fail',
    message: 'Request failed',
    details: {
      apiKey: 'super-secret-key',
      'X-Plex-Token': 'plex-secret-123',
      nested: { cookie: 'sid=abc', safeFlag: true }
    },
    err: new Error('Boom')
  });

  assert.equal(entry.details.apiKey, '[REDACTED]');
  assert.equal(entry.details['X-Plex-Token'], '[REDACTED]');
  assert.equal(entry.details.nested.cookie, '[REDACTED]');
  assert.equal(entry.details.nested.safeFlag, true);
  assert.equal(lines[0].meta.apiKey, '[REDACTED]');
  assert.equal(lines[0].err.message, 'Boom');
  assert.equal(emitted.length, 1);
  assert.equal(emitted[0].payload.details.apiKey, '[REDACTED]');

  const cyc = { token: 'secret' };
  cyc.self = cyc;
  const redCyc = sanitizeAndRedact(cyc);
  assert.equal(redCyc.token, '[REDACTED]');
  assert.equal(redCyc.self, '[Circular]');
});

test('attachAdminLogSocket rejects non-admin sockets and allows verified admins to join admin:logs', async () => {
  const io = new EventEmitter();
  attachAdminLogSocket(io, {
    isAdminSocket: async sock => Boolean(sock.data?.user?.isAdmin)
  });

  const joined = [];
  const left = [];
  const memberSock = Object.assign(new EventEmitter(), {
    data: { user: { id: 'u1', isAdmin: false } },
    join(r) { joined.push(r); },
    leave(r) { left.push(r); }
  });
  io.emit('connection', memberSock);

  const memberAck = await new Promise(res => memberSock.emit('admin:logs:join', {}, res));
  assert.equal(memberAck.success, false);
  assert.deepEqual(joined, []);
  assert.deepEqual(left, ['admin:logs']);

  const adminSock = Object.assign(new EventEmitter(), {
    data: { user: { id: 'a1', isAdmin: true } },
    join(r) { joined.push(r); },
    leave(r) { left.push(r); }
  });
  io.emit('connection', adminSock);

  const adminAck = await new Promise(res => adminSock.emit('admin:logs:join', {}, res));
  assert.equal(adminAck.success, true);
  assert.deepEqual(joined, ['admin:logs']);
});

test('legacy logAlert / logErr aliases preserve filter queries in getRecentLogs', () => {
  const { stream } = createMemoryStream();
  const logger = createLoggerService({ service: 'bingo', destination: stream });
  logger.logAlert({ roomCode: 'ROOM1', action: 'claim_win', message: 'Won!' });
  logger.logErr({ action: 'db_err', message: 'Failed' });

  assert.equal(logger.getRecentLogs({ level: 'alert' }).total, 1);
  assert.equal(logger.getRecentLogs({ level: 'err' }).total, 1);
  assert.equal(logger.getRecentLogs({ level: 'error' }).total, 1);
  assert.equal(logger.getRecentLogs({ roomCode: 'room1' }).total, 1);
  assert.equal(typeof cjsLoggerPkg.createLoggerService, 'function');
  assert.equal(typeof cjsLoggerPkg.createAdminLogsRouter, 'function');
});
