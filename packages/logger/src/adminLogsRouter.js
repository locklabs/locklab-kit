import express from 'express';

export function toCsvCell(val) {
  let s = String(val ?? '');
  if (/^[=+\-@\t\r]|^\s+[=+\-@]/.test(s)) {
    s = `'${s}`;
  }
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function formatLogsCsv(logs = []) {
  const cols = ['id', 'timestamp', 'level', 'module', 'action', 'requestId', 'actor', 'message'];
  return [cols.join(','), ...logs.map(row => cols.map(c => toCsvCell(row[c])).join(','))].join('\n');
}

export function formatLogsNdjson(logs = []) {
  return logs.map(row => JSON.stringify(row)).join('\n');
}

export function createAdminLogsRouter({ loggerService, serviceName = 'locklab' } = {}) {
  const router = express.Router();

  const buildParams = q => ({
    source: q.source || 'live',
    level: q.level || 'all',
    module: q.module || '',
    action: q.action || '',
    requestId: q.requestId || '',
    roomCode: q.roomCode || '',
    search: q.search ?? q.q ?? '',
    from: q.from || '',
    to: q.to || '',
    limit: q.limit || 100,
    offset: q.offset || 0
  });

  router.get('/', async (req, res, next) => {
    try {
      const params = buildParams(req.query);
      const result = await loggerService.queryLogs(params);
      if (req.query.format === 'csv') {
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="${serviceName}-audit-logs.csv"`);
        return res.send(formatLogsCsv(result.logs));
      }
      if (req.query.format === 'ndjson') {
        res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="${serviceName}-audit-logs.ndjson"`);
        return res.send(formatLogsNdjson(result.logs));
      }
      return res.json(result);
    } catch (err) {
      return next(err);
    }
  });

  router.get('/export', async (req, res, next) => {
    try {
      const format = String(req.query.format || 'ndjson').toLowerCase();
      const params = { ...buildParams(req.query), limit: req.query.limit || 1000 };
      const result = await loggerService.queryLogs(params);
      if (format === 'csv') {
        res.setHeader('Content-Type', 'text/csv; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="${serviceName}-audit-logs.csv"`);
        return res.send(formatLogsCsv(result.logs));
      }
      if (format === 'json') {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="${serviceName}-audit-logs.json"`);
        return res.json(result);
      }
      res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${serviceName}-audit-logs.ndjson"`);
      return res.send(formatLogsNdjson(result.logs));
    } catch (err) {
      return next(err);
    }
  });

  router.delete('/', (_req, res) => {
    res.json(loggerService.clearLogs());
  });

  return router;
}
