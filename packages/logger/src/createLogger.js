import pino from 'pino';
import { sanitizeAndRedact, serializeError, PINO_REDACT_PATHS } from './redact.js';
import { getRequestContext } from './requestContext.js';
import { defineAuditLogModel } from './auditModel.js';
import { ADMIN_LOGS_ROOM } from './socketBridge.js';

function resolveSequelizeOp(seq) {
  return seq?.Sequelize?.Op || seq?.constructor?.Op || null;
}

const LEVEL_TO_PINO = {
  trace: 'trace',
  debug: 'debug',
  info: 'info',
  warn: 'warn',
  alert: 'warn',
  err: 'error',
  error: 'error',
  fatal: 'fatal'
};

const LEVEL_FILTER_ALIASES = {
  err: ['err', 'error'],
  error: ['err', 'error'],
  alert: ['alert'],
  warn: ['warn', 'alert'],
  info: ['info'],
  debug: ['debug'],
  fatal: ['fatal']
};

export function resolveActor(target) {
  if (!target) return null;
  if (typeof target === 'string') return target.trim() || null;
  const u = target.user || target;
  const rawNick = target.nickname !== undefined ? target.nickname : u?.nickname;
  if (typeof rawNick === 'string' && rawNick.trim()) return rawNick.trim();
  const rawId = target.userId !== undefined ? target.userId : (u?.id || u?.userId || u?.user_id);
  if (rawId !== undefined && rawId !== null && String(rawId).trim()) return String(rawId).trim();
  if (typeof target.actor === 'string' && target.actor.trim()) return target.actor.trim();
  return null;
}

export function createLoggerService({
  service = 'locklab',
  env = process.env.NODE_ENV || 'development',
  level = process.env.LOG_LEVEL || 'info',
  maxBufferSize = 500,
  retentionDays = 30,
  destination = process.stdout,
  sequelize = null,
  AuditLogModel = null
} = {}) {
  const bufferLimit = Math.max(50, Math.min(5000, Number(maxBufferSize) || 500));
  const retentionMs = Math.max(1, Number(retentionDays) || 30) * 86_400_000;
  const logBuffer = [];
  let logIdCounter = 1;
  let ioInstance = null;
  let activeAuditModel = AuditLogModel || null;
  let pendingWrites = new Set();

  if (!activeAuditModel && sequelize) {
    try {
      const SequelizeLib = sequelize.constructor;
      activeAuditModel = defineAuditLogModel(sequelize, SequelizeLib.DataTypes || sequelize.Sequelize?.DataTypes);
    } catch {}
  }

  const pinoLogger = pino(
    {
      level: LEVEL_TO_PINO[String(level).toLowerCase()] || 'info',
      base: { service, env },
      timestamp: pino.stdTimeFunctions.isoTime,
      messageKey: 'msg',
      formatters: {
        level(label) {
          return { level: label };
        }
      },
      redact: {
        paths: PINO_REDACT_PATHS,
        censor: '[REDACTED]'
      }
    },
    destination
  );

  function setIo(io) {
    ioInstance = io;
  }

  function attachSequelize(seq, model = null) {
    if (model) {
      activeAuditModel = model;
      return;
    }
    if (seq) {
      const DataTypes = seq.Sequelize?.DataTypes || seq.constructor?.DataTypes;
      if (DataTypes) activeAuditModel = defineAuditLogModel(seq, DataTypes);
    }
  }

  function emitLiveLog(entry) {
    if (!ioInstance) return;
    try {
      // Strictly scope real-time log broadcasts to 'admin:logs' whenever Socket.io Server is attached.
      if (typeof ioInstance.to === 'function') {
        ioInstance.to(ADMIN_LOGS_ROOM).emit('log_event', entry);
      } else if (typeof ioInstance.emit === 'function') {
        ioInstance.emit('log_event', entry);
      }
    } catch {}
  }

  function persistAuditEntry(entry) {
    if (!activeAuditModel) return;
    const metaPayload = sanitizeAndRedact({
      ...(entry.details || {}),
      ...(entry.http ? { http: entry.http } : {}),
      ...(entry.err ? { err: entry.err } : {}),
      ...(entry.nickname ? { nickname: entry.nickname } : {}),
      ...(entry.roomCode ? { roomCode: entry.roomCode } : {}),
      ...(entry.tileIndex !== null && entry.tileIndex !== undefined ? { tileIndex: entry.tileIndex } : {}),
      ...(entry.tileContent ? { tileContent: entry.tileContent } : {})
    });

    const p = Promise.resolve()
      .then(() =>
        activeAuditModel.create({
          id: entry.id,
          timestamp: new Date(entry.timestamp),
          level: entry.level,
          service: entry.service,
          module: entry.module,
          action: entry.action,
          request_id: entry.requestId,
          user_id: entry.userId,
          actor: entry.actor,
          message: String(entry.message || '').slice(0, 8000),
          meta_json: Object.keys(metaPayload).length ? JSON.stringify(metaPayload) : null
        })
      )
      .catch(() => {})
      .finally(() => pendingWrites.delete(p));
    pendingWrites.add(p);
  }

  function pruneOldAuditLogs(cutoffDate = new Date(Date.now() - retentionMs)) {
    const Op = resolveSequelizeOp(activeAuditModel?.sequelize || sequelize);
    if (!activeAuditModel || !Op) return Promise.resolve(0);
    return activeAuditModel.destroy({ where: { timestamp: { [Op.lt]: cutoffDate } } }).catch(() => 0);
  }

  function flush() {
    return Promise.all(Array.from(pendingWrites));
  }

  function log(rawLevel, data = {}) {
    const requestedLevel = String(rawLevel || 'info').toLowerCase();
    const pinoMethod = LEVEL_TO_PINO[requestedLevel] || 'info';
    const ctx = getRequestContext();

    const rawDetails = data.meta ?? data.details ?? null;
    const redactedDetails = rawDetails !== null && rawDetails !== undefined
      ? (typeof rawDetails === 'object' ? sanitizeAndRedact(rawDetails) : { value: String(rawDetails) })
      : null;

    const userObj = data.user || data.actor?.user || (typeof data.actor === 'object' ? data.actor : null);
    const rawNick = data.nickname !== undefined ? data.nickname : userObj?.nickname;
    const cleanNickname = typeof rawNick === 'string' && rawNick.trim()
      ? rawNick.trim()
      : (ctx?.nickname || null);
    const rawId = data.userId !== undefined ? data.userId : (userObj?.id || userObj?.userId || userObj?.user_id);
    const cleanUserId = rawId !== undefined && rawId !== null && String(rawId).trim()
      ? String(rawId).trim()
      : (ctx?.userId || null);
    const resolvedActor = resolveActor({ ...data, nickname: cleanNickname, userId: cleanUserId }) || ctx?.actor || null;
    const requestId = data.requestId || ctx?.requestId || null;
    const mod = data.module || 'app';
    const action = data.action || 'system';
    const message = String(data.message ?? data.msg ?? '');
    const errObj = data.err ? serializeError(data.err) : null;
    const httpObj = data.http ? sanitizeAndRedact(data.http) : null;
    const timestamp = new Date().toISOString();

    const entry = {
      id: `log_${Date.now()}_${logIdCounter++}`,
      timestamp,
      level: ['alert', 'err', 'debug', 'info', 'warn', 'error', 'fatal'].includes(requestedLevel) ? requestedLevel : 'info',
      service,
      module: mod,
      action,
      requestId,
      userId: cleanUserId,
      nickname: cleanNickname,
      actor: resolvedActor,
      ...(data.roomCode !== undefined ? { roomCode: data.roomCode || null } : {}),
      ...(data.tileIndex !== undefined ? { tileIndex: data.tileIndex !== null ? Number(data.tileIndex) : null } : {}),
      ...(data.tileContent !== undefined ? { tileContent: data.tileContent || null } : {}),
      message,
      details: redactedDetails,
      ...(httpObj ? { http: httpObj } : {}),
      ...(errObj ? { err: errObj } : {})
    };

    logBuffer.push(entry);
    if (logBuffer.length > bufferLimit) logBuffer.shift();

    // Emit single-line NDJSON via Pino for Grafana Alloy -> Loki
    const pinoPayload = {
      module: mod,
      action,
      requestId,
      userId: cleanUserId,
      actor: resolvedActor,
      ...(requestedLevel === 'alert' ? { severity: 'alert', audit: true } : {}),
      ...(httpObj ? { http: httpObj } : {}),
      ...(errObj ? { err: errObj } : {}),
      ...(redactedDetails ? { meta: redactedDetails } : {})
    };
    pinoLogger[pinoMethod](pinoPayload, message);

    emitLiveLog(entry);

    const shouldPersist =
      data.audit === true ||
      ['warn', 'alert', 'err', 'error', 'fatal'].includes(requestedLevel);
    if (shouldPersist) {
      persistAuditEntry(entry);
    }

    return entry;
  }

  function filterEntries(entries, { level: lvl = 'all', module = '', action = '', requestId = '', roomCode = '', search = '', from = '', to = '' } = {}) {
    let filtered = entries.slice();
    if (lvl && lvl !== 'all') {
      const allowed = LEVEL_FILTER_ALIASES[String(lvl).toLowerCase()] || [String(lvl).toLowerCase()];
      filtered = filtered.filter(l => allowed.includes(String(l.level || '').toLowerCase()));
    }
    if (module && module.trim()) {
      const m = module.trim().toLowerCase();
      filtered = filtered.filter(l => String(l.module || '').toLowerCase() === m);
    }
    if (action && action.trim()) {
      const a = action.trim().toLowerCase();
      filtered = filtered.filter(l => String(l.action || '').toLowerCase().includes(a));
    }
    if (requestId && requestId.trim()) {
      const rid = requestId.trim();
      filtered = filtered.filter(l => l.requestId === rid);
    }
    if (roomCode && roomCode.trim()) {
      const rc = roomCode.trim().toUpperCase();
      filtered = filtered.filter(l => l.roomCode && String(l.roomCode).toUpperCase() === rc);
    }
    if (from) {
      const fromTs = Date.parse(from);
      if (Number.isFinite(fromTs)) filtered = filtered.filter(l => Date.parse(l.timestamp) >= fromTs);
    }
    if (to) {
      const toTs = Date.parse(to);
      if (Number.isFinite(toTs)) filtered = filtered.filter(l => Date.parse(l.timestamp) <= toTs);
    }
    if (search && String(search).trim()) {
      const s = String(search).trim().toLowerCase();
      filtered = filtered.filter(l =>
        (l.message && l.message.toLowerCase().includes(s)) ||
        (l.action && l.action.toLowerCase().includes(s)) ||
        (l.module && l.module.toLowerCase().includes(s)) ||
        (l.requestId && l.requestId.toLowerCase().includes(s)) ||
        (l.nickname && l.nickname.toLowerCase().includes(s)) ||
        (l.userId && l.userId.toLowerCase().includes(s)) ||
        (l.actor && l.actor.toLowerCase().includes(s)) ||
        (l.tileContent && String(l.tileContent).toLowerCase().includes(s)) ||
        (l.roomCode && String(l.roomCode).toLowerCase().includes(s))
      );
    }
    return filtered;
  }

  function getRecentLogs(opts = {}) {
    const filtered = filterEntries(logBuffer, opts);
    filtered.reverse();
    const total = filtered.length;
    const safeOffset = Math.max(0, parseInt(opts.offset, 10) || 0);
    const safeLimit = Math.min(1000, Math.max(1, parseInt(opts.limit, 10) || 100));
    return {
      total,
      logs: filtered.slice(safeOffset, safeOffset + safeLimit)
    };
  }

  function normalizeAuditRow(r) {
    let parsedMeta = null;
    if (r.meta_json) {
      if (typeof r.meta_json === 'object') {
        parsedMeta = r.meta_json;
      } else {
        try { parsedMeta = JSON.parse(r.meta_json); } catch {}
      }
    }
    const metaObj = parsedMeta && typeof parsedMeta === 'object' && !Array.isArray(parsedMeta) ? parsedMeta : null;
    return {
      id: r.id,
      timestamp: new Date(r.timestamp).toISOString(),
      level: r.level,
      service: r.service,
      module: r.module,
      action: r.action,
      requestId: r.request_id,
      userId: r.user_id,
      nickname: metaObj?.nickname ?? null,
      actor: r.actor,
      ...(metaObj?.roomCode !== undefined ? { roomCode: metaObj.roomCode } : {}),
      ...(metaObj?.tileIndex !== undefined ? { tileIndex: metaObj.tileIndex } : {}),
      ...(metaObj?.tileContent !== undefined ? { tileContent: metaObj.tileContent } : {}),
      message: r.message,
      details: parsedMeta,
      ...(metaObj?.http ? { http: metaObj.http } : {}),
      ...(metaObj?.err ? { err: metaObj.err } : {})
    };
  }

  async function queryLogs(opts = {}) {
    const source = String(opts.source || 'live').toLowerCase();
    const seq = activeAuditModel?.sequelize || sequelize;
    const Op = resolveSequelizeOp(seq);
    if (source !== 'audit' || !activeAuditModel || !Op) {
      return getRecentLogs(opts);
    }

    const safeOffset = Math.max(0, parseInt(opts.offset, 10) || 0);
    const safeLimit = Math.min(1000, Math.max(1, parseInt(opts.limit, 10) || 100));
    const hasSqlFunctions = Boolean(
      typeof seq?.where === 'function' &&
      typeof seq?.fn === 'function' &&
      typeof seq?.col === 'function'
    );

    const where = {};
    const andConditions = [];
    let requiresPostFilter = !hasSqlFunctions;

    if (opts.level && opts.level !== 'all') {
      const aliases = LEVEL_FILTER_ALIASES[String(opts.level).toLowerCase()] || [String(opts.level).toLowerCase()];
      where.level = { [Op.in]: aliases };
    }
    if (opts.requestId && opts.requestId.trim()) {
      where.request_id = opts.requestId.trim();
    }

    const fromTs = opts.from ? Date.parse(opts.from) : NaN;
    const toTs = opts.to ? Date.parse(opts.to) : NaN;
    if (Number.isFinite(fromTs) || Number.isFinite(toTs)) {
      where.timestamp = {};
      if (Number.isFinite(fromTs)) where.timestamp[Op.gte] = new Date(fromTs);
      if (Number.isFinite(toTs)) where.timestamp[Op.lte] = new Date(toTs);
    }

    if (opts.module && opts.module.trim()) {
      const modLower = opts.module.trim().toLowerCase();
      if (hasSqlFunctions) {
        andConditions.push(seq.where(seq.fn('LOWER', seq.col('module')), modLower));
      }
    }

    const hasJsonOrLikeEscape = val => /["\\]/.test(val);

    if (opts.action && opts.action.trim()) {
      const actLower = opts.action.trim().toLowerCase();
      if (hasJsonOrLikeEscape(actLower)) {
        requiresPostFilter = true;
      } else {
        if (/[%_]/.test(actLower)) requiresPostFilter = true;
        if (hasSqlFunctions && Op.like) {
          andConditions.push(seq.where(seq.fn('LOWER', seq.col('action')), { [Op.like]: `%${actLower}%` }));
        } else {
          requiresPostFilter = true;
        }
      }
    }

    if (opts.roomCode && opts.roomCode.trim()) {
      requiresPostFilter = true;
      const rcLower = opts.roomCode.trim().toLowerCase();
      if (!hasJsonOrLikeEscape(rcLower) && hasSqlFunctions && Op.like) {
        andConditions.push(seq.where(seq.fn('LOWER', seq.col('meta_json')), { [Op.like]: `%${rcLower}%` }));
      }
    }

    if (opts.search && String(opts.search).trim()) {
      requiresPostFilter = true;
      const sLower = String(opts.search).trim().toLowerCase();
      if (!hasJsonOrLikeEscape(sLower) && hasSqlFunctions && Op.like && Op.or) {
        const searchCols = ['message', 'action', 'module', 'request_id', 'user_id', 'actor', 'meta_json'];
        andConditions.push({
          [Op.or]: searchCols.map(col => seq.where(seq.fn('LOWER', seq.col(col)), { [Op.like]: `%${sLower}%` }))
        });
      }
    }

    if (andConditions.length > 0 && Op.and) {
      where[Op.and] = andConditions;
    }

    if (!requiresPostFilter) {
      let total = 0;
      if (typeof activeAuditModel.count === 'function') {
        total = Number(await activeAuditModel.count({ where })) || 0;
      } else {
        const countRows = await activeAuditModel.findAll({
          where,
          attributes: [[seq.fn('COUNT', seq.col('id')), 'cnt']],
          raw: true
        });
        total = Number(countRows?.[0]?.cnt ?? 0) || 0;
      }
      const rows = await activeAuditModel.findAll({
        where,
        order: [['timestamp', 'DESC'], ['id', 'DESC']],
        limit: safeLimit,
        offset: safeOffset,
        raw: true
      });
      return {
        total,
        logs: rows.map(normalizeAuditRow)
      };
    }

    const rows = await activeAuditModel.findAll({
      where,
      order: [['timestamp', 'DESC'], ['id', 'DESC']],
      raw: true
    });
    const normalized = rows.map(normalizeAuditRow);
    const filtered = filterEntries(normalized, opts);
    return {
      total: filtered.length,
      logs: filtered.slice(safeOffset, safeOffset + safeLimit)
    };
  }

  function clearLogs() {
    logBuffer.length = 0;
    return { success: true };
  }

  function child(bindings = {}) {
    const childModule = bindings.module || 'app';
    return {
      log: (lvl, d = {}) => log(lvl, { module: childModule, ...bindings, ...d }),
      debug: d => log('debug', { module: childModule, ...bindings, ...d }),
      info: d => log('info', { module: childModule, ...bindings, ...d }),
      warn: d => log('warn', { module: childModule, ...bindings, ...d }),
      error: d => log('error', { module: childModule, ...bindings, ...d }),
      fatal: d => log('fatal', { module: childModule, ...bindings, ...d })
    };
  }

  return {
    pino: pinoLogger,
    setIo,
    attachSequelize,
    resolveActor,
    child,
    log,
    logDebug: data => log('debug', data),
    logInfo: data => log('info', data),
    logWarn: data => log('warn', data),
    logAlert: data => log('alert', data),
    logErr: data => log('err', data),
    logError: data => log('error', data),
    logFatal: data => log('fatal', data),
    getRecentLogs,
    queryLogs,
    clearLogs,
    pruneOldAuditLogs,
    flush
  };
}
