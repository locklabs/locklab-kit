export const PINO_REDACT_PATHS: string[];
export const SENSITIVE_KEY_PATTERN: RegExp;
export const AUDIT_LOG_TABLE: string;
export const ADMIN_LOGS_ROOM: string;

export function sanitizeAndRedact<T = unknown>(input: T): T;
export function serializeError(err: unknown): Record<string, unknown> | null;
export function resolveActor(target: unknown): string | null;

export function getRequestContext(): Record<string, unknown> | null;
export function runWithRequestContext<T>(ctx: Record<string, unknown>, fn: () => T): T;
export function updateRequestContextActor(actor: Record<string, unknown>): void;
export function createRequestContextMiddleware(options?: Record<string, unknown>): (req: any, res: any, next: any) => void;

export function defineAuditLogModel(sequelize: any, DataTypes: any): any;
export function createAuditLogMigration(options?: Record<string, unknown>): {
  up: (queryInterface: any, Sequelize: any) => Promise<void>;
  down: (queryInterface: any) => Promise<void>;
};

export function attachAdminLogSocket(
  io: any,
  options?: { isAdminSocket?: (socket: any) => boolean | Promise<boolean> }
): () => void;
export function evictAdminSockets(io: any, criteria?: Record<string, unknown>): number;

export function toCsvCell(val: unknown): string;
export function formatLogsCsv(logs?: Array<Record<string, unknown>>): string;
export function formatLogsNdjson(logs?: Array<Record<string, unknown>>): string;
export function createAdminLogsRouter(options?: { loggerService: any; serviceName?: string }): any;

export interface LogQueryOptions {
  source?: 'live' | 'audit' | string;
  level?: string;
  module?: string;
  action?: string;
  requestId?: string;
  roomCode?: string;
  search?: string;
  from?: string;
  to?: string;
  limit?: number | string;
  offset?: number | string;
}

export function createLoggerService(options?: {
  service?: string;
  env?: string;
  level?: string;
  maxBufferSize?: number;
  retentionDays?: number;
  destination?: any;
  sequelize?: any;
  AuditLogModel?: any;
}): {
  pino: any;
  setIo: (io: any) => void;
  attachSequelize: (sequelize: any, model?: any) => void;
  resolveActor: (target: unknown) => string | null;
  child: (bindings?: Record<string, unknown>) => Record<string, (data?: Record<string, unknown>) => any>;
  log: (level: string, data?: Record<string, unknown>) => Record<string, unknown>;
  logDebug: (data?: Record<string, unknown>) => Record<string, unknown>;
  logInfo: (data?: Record<string, unknown>) => Record<string, unknown>;
  logWarn: (data?: Record<string, unknown>) => Record<string, unknown>;
  logAlert: (data?: Record<string, unknown>) => Record<string, unknown>;
  logErr: (data?: Record<string, unknown>) => Record<string, unknown>;
  logError: (data?: Record<string, unknown>) => Record<string, unknown>;
  logFatal: (data?: Record<string, unknown>) => Record<string, unknown>;
  getRecentLogs: (opts?: LogQueryOptions) => { total: number; logs: Array<Record<string, unknown>> };
  queryLogs: (opts?: LogQueryOptions) => Promise<{ total: number; logs: Array<Record<string, unknown>> }>;
  clearLogs: () => { success: boolean };
  pruneOldAuditLogs: (cutoffDate?: Date) => Promise<number>;
  flush: () => Promise<unknown[]>;
};
