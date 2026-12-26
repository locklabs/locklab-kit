import test from 'node:test';
import assert from 'node:assert/strict';
import { Writable } from 'node:stream';
import { EventEmitter } from 'node:events';
import { createRequire } from 'node:module';
import {
  createLoggerService,
  createRequestContextMiddleware,
  attachAdminLogSocket,
  sanitizeAndRedact,
  formatLogsCsv,
  toCsvCell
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

function createSqlFaithfulAuditHarness() {
  const Op = {
    in: Symbol('in'),
    gte: Symbol('gte'),
    lte: Symbol('lte'),
    lt: Symbol('lt'),
    like: Symbol('like'),
    and: Symbol('and'),
    or: Symbol('or')
  };
  const rows = [];

  const sqlLikeToRegex = pattern => {
    let out = '^';
    for (const ch of String(pattern)) {
      if (ch === '%') out += '[\\s\\S]*';
      else if (ch === '_') out += '[\\s\\S]';
      else out += ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }
    return new RegExp(out);
  };

  const evalValue = (val, cond) => {
    if (cond && typeof cond === 'object' && !(cond instanceof Date)) {
      if (Op.in in cond) return cond[Op.in].includes(val);
      if (Op.like in cond) return val !== null && val !== undefined && sqlLikeToRegex(cond[Op.like]).test(String(val));
      const keys = [...Object.keys(cond), ...Object.getOwnPropertySymbols(cond)];
      if (keys.length === 0) return false; // Sequelize empty `{}` predicate matches 0 rows
      if (Op.gte in cond && !(new Date(val) >= cond[Op.gte])) return false;
      if (Op.lte in cond && !(new Date(val) <= cond[Op.lte])) return false;
      if (Op.lt in cond && !(new Date(val) < cond[Op.lt])) return false;
      return true;
    }
    return val === cond;
  };

  const evalWhere = (row, where = {}) => {
    for (const [col, cond] of Object.entries(where)) {
      if (!evalValue(row[col], cond)) return false;
    }
    if (where[Op.and]) {
      for (const sub of where[Op.and]) {
        if (!evalClause(row, sub)) return false;
      }
    }
    if (where[Op.or]) {
      if (!where[Op.or].some(sub => evalClause(row, sub))) return false;
    }
    return true;
  };

  const evalClause = (row, clause) => {
    if (clause?.__isSeqWhere) {
      const lhs = clause.lhs?.__fn === 'LOWER'
        ? (row[clause.lhs.col] === null || row[clause.lhs.col] === undefined ? null : String(row[clause.lhs.col]).toLowerCase())
        : row[clause.lhs?.col];
      return evalValue(lhs, clause.rhs);
    }
    return evalWhere(row, clause);
  };

  const sequelize = {
    Sequelize: { Op },
    col: name => ({ __col: true, name }),
    fn: (fnName, arg) => ({ __fn: fnName, col: arg?.name }),
    where: (lhs, rhs) => ({ __isSeqWhere: true, lhs, rhs })
  };

  // Mimics gachawheel/bingo createAuditLogAdapter (`{ sequelize, create, destroy, findAll }` without `.count`)
  const adapter = {
    sequelize,
    async create(record) {
      rows.push({ ...record });
      return record;
    },
    async destroy({ where } = {}) {
      const before = rows.length;
      const kept = rows.filter(r => !evalWhere(r, where));
      rows.length = 0;
      rows.push(...kept);
      return before - rows.length;
    },
    async findAll({ where = {}, attributes, order, limit, offset } = {}) {
      const matched = rows.filter(r => evalWhere(r, where));
      if (Array.isArray(attributes) && attributes[0]?.[0]?.__fn === 'COUNT') {
        const alias = attributes[0][1] || 'cnt';
        return [{ [alias]: matched.length }];
      }
      const sorted = matched.slice().sort((a, b) => {
        const tDiff = new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
        if (tDiff !== 0) return tDiff;
        return String(b.id).localeCompare(String(a.id));
      });
      const start = offset || 0;
      const end = typeof limit === 'number' ? start + limit : undefined;
      return sorted.slice(start, end);
    }
  };

  return { sequelize, adapter, rows };
}

test('queryLogs(source=audit) restores roomCode/tileContent, matches module case-insensitively, ignores NaN dates, and paginates > 1000 rows', async () => {
  const { stream } = createMemoryStream();
  const { sequelize, adapter, rows } = createSqlFaithfulAuditHarness();

  // Pre-seed 1,105 persisted audit rows so oldest records sit past the former 1,000-row cap
  const baseTs = Date.parse('2026-12-01T00:00:00.000Z');
  rows.push({
    id: 'log_old_1',
    timestamp: new Date(baseTs),
    level: 'alert',
    service: 'bingo',
    module: 'gameplay',
    action: 'legacy_claim_win',
    request_id: 'req-old-1',
    user_id: 'USR_OLD',
    actor: 'RetroHost',
    message: 'Completed vintage board',
    meta_json: JSON.stringify({ roomCode: 'OLDROOM', tileIndex: 12, tileContent: 'Ancient Bingo Tile', nickname: 'RetroHost' })
  });
  for (let i = 0; i < 1104; i++) {
    rows.push({
      id: `log_fill_${String(i).padStart(4, '0')}`,
      timestamp: new Date(baseTs + (i + 1) * 1000),
      level: 'warn',
      service: 'bingo',
      module: 'auth',
      action: 'rate_notice',
      request_id: `req-${i}`,
      user_id: 'USR1',
      actor: 'Player',
      message: `Event ${i}`,
      meta_json: null
    });
  }

  const logger = createLoggerService({ service: 'bingo', destination: stream, sequelize, AuditLogModel: adapter });
  logger.logAlert({
    module: 'Auth',
    action: 'tile_hit',
    roomCode: 'ABCD',
    tileIndex: 4,
    tileContent: 'Forgot to mute mic',
    nickname: 'Momo',
    userId: 'USR9',
    message: 'Marked square'
  });
  await logger.flush();

  // 1. Metadata restoration: roomCode & tileContent search on source=audit
  const byRoom = await logger.queryLogs({ source: 'audit', roomCode: 'abcd' });
  assert.equal(byRoom.total, 1);
  assert.equal(byRoom.logs[0].roomCode, 'ABCD');
  assert.equal(byRoom.logs[0].tileIndex, 4);
  assert.equal(byRoom.logs[0].tileContent, 'Forgot to mute mic');

  const byTileSearch = await logger.queryLogs({ source: 'audit', search: 'mute mic' });
  assert.equal(byTileSearch.total, 1);
  assert.equal(byTileSearch.logs[0].roomCode, 'ABCD');

  // 2. Case-insensitive module matching (`auth` matches `Auth` and `auth`)
  const byModuleUpper = await logger.queryLogs({ source: 'audit', module: 'AUTH', limit: 5 });
  assert.equal(byModuleUpper.total, 1105);
  assert.equal(byModuleUpper.logs.length, 5);

  // 3. Invalid date bounds do not poison where.timestamp with `{}`
  const withBadDate = await logger.queryLogs({ source: 'audit', from: 'not-a-valid-date', limit: 10 });
  assert.equal(withBadDate.total, 1106);

  // 4. Queries & pagination reach beyond 1,000 rows without silent pre-filter truncation
  const beyond1000 = await logger.queryLogs({ source: 'audit', offset: 1100, limit: 20 });
  assert.equal(beyond1000.total, 1106);
  assert.equal(beyond1000.logs.length, 6);
  assert.equal(beyond1000.logs[5].id, 'log_old_1');

  const oldRoomLookup = await logger.queryLogs({ source: 'audit', roomCode: 'oldroom' });
  assert.equal(oldRoomLookup.total, 1);
  assert.equal(oldRoomLookup.logs[0].id, 'log_old_1');

  const oldTileSearch = await logger.queryLogs({ source: 'audit', search: 'ancient bingo tile' });
  assert.equal(oldTileSearch.total, 1);
  assert.equal(oldTileSearch.logs[0].id, 'log_old_1');

  // 5. Quoted & backslash search terms in meta_json / message match identically across live and persisted audit
  logger.logAlert({
    module: 'gameplay',
    action: 'quote_test',
    roomCode: 'QROOM',
    tileContent: 'Someone shouted "BINGO!" loudly',
    message: 'Archive path C:\\games\\bingo\\data\\'
  });
  await logger.flush();

  const quotedLive = logger.getRecentLogs({ search: '"BINGO!"' });
  const quotedAudit = await logger.queryLogs({ source: 'audit', search: '"BINGO!"' });
  assert.equal(quotedLive.total, 1);
  assert.equal(quotedAudit.total, 1);
  assert.equal(quotedAudit.logs[0].roomCode, 'QROOM');

  const slashAudit = await logger.queryLogs({ source: 'audit', search: 'C:\\games\\bingo\\data\\' });
  assert.equal(slashAudit.total, 1);
  assert.equal(slashAudit.logs[0].roomCode, 'QROOM');
});

test('formatLogsCsv / toCsvCell neutralizes spreadsheet formula injection (CWE-1236)', () => {
  assert.equal(toCsvCell('=1+1'), "'=1+1");
  assert.equal(toCsvCell('+cmd'), "'+cmd");
  assert.equal(toCsvCell('-2+3'), "'-2+3");
  assert.equal(toCsvCell('@SUM(A1:A2)'), "'@SUM(A1:A2)");
  assert.equal(toCsvCell('\t=1+1'), "'\t=1+1");
  assert.equal(toCsvCell('  =HYPERLINK("https://evil.invalid")'), `"'  =HYPERLINK(""https://evil.invalid"")"`);
  assert.equal(toCsvCell('Normal message'), 'Normal message');

  const csv = formatLogsCsv([
    {
      id: 'log_1',
      timestamp: '2026-12-25T00:00:00.000Z',
      level: 'warn',
      module: 'http',
      action: 'api_warn',
      requestId: 'req_1',
      actor: '=CMD|\' /C calc\'!A0',
      message: '@IMPORTXML("http://169.254.169.254","//")'
    }
  ]);
  const lines = csv.split('\n');
  assert.equal(lines.length, 2);
  assert.ok(lines[1].includes(",'=CMD|' /C calc'!A0,"), `Unexpected actor cell in: ${lines[1]}`);
  assert.ok(lines[1].endsWith(`"'@IMPORTXML(""http://169.254.169.254"",""//"")"`), `Unexpected message cell in: ${lines[1]}`);
});
