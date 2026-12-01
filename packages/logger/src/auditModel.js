export const AUDIT_LOG_TABLE = 'audit_logs';

export function defineAuditLogModel(sequelize, DataTypes) {
  if (sequelize.models?.AuditLog) return sequelize.models.AuditLog;

  return sequelize.define(
    'AuditLog',
    {
      id: { type: DataTypes.STRING(64), primaryKey: true },
      timestamp: { type: DataTypes.DATE, allowNull: false },
      level: { type: DataTypes.STRING(16), allowNull: false },
      service: { type: DataTypes.STRING(64), allowNull: false, defaultValue: 'locklab' },
      module: { type: DataTypes.STRING(64), allowNull: false, defaultValue: 'app' },
      action: { type: DataTypes.STRING(96), allowNull: false, defaultValue: 'system' },
      request_id: { type: DataTypes.STRING(64), allowNull: true },
      user_id: { type: DataTypes.STRING(64), allowNull: true },
      actor: { type: DataTypes.STRING(128), allowNull: true },
      message: { type: DataTypes.TEXT, allowNull: false },
      meta_json: { type: DataTypes.TEXT, allowNull: true }
    },
    {
      tableName: AUDIT_LOG_TABLE,
      timestamps: false
    }
  );
}

export function createAuditLogMigration() {
  return {
    async up(queryInterface, Sequelize) {
      const exists = await queryInterface.showAllTables().then(tables =>
        tables.some(t => String(t?.tableName || t).toLowerCase() === AUDIT_LOG_TABLE)
      );
      if (exists) return;

      await queryInterface.createTable(AUDIT_LOG_TABLE, {
        id: { type: Sequelize.STRING(64), primaryKey: true },
        timestamp: { type: Sequelize.DATE, allowNull: false },
        level: { type: Sequelize.STRING(16), allowNull: false },
        service: { type: Sequelize.STRING(64), allowNull: false, defaultValue: 'locklab' },
        module: { type: Sequelize.STRING(64), allowNull: false, defaultValue: 'app' },
        action: { type: Sequelize.STRING(96), allowNull: false, defaultValue: 'system' },
        request_id: { type: Sequelize.STRING(64), allowNull: true },
        user_id: { type: Sequelize.STRING(64), allowNull: true },
        actor: { type: Sequelize.STRING(128), allowNull: true },
        message: { type: Sequelize.TEXT, allowNull: false },
        meta_json: { type: Sequelize.TEXT, allowNull: true }
      });

      await queryInterface.addIndex(AUDIT_LOG_TABLE, ['timestamp'], { name: 'idx_audit_logs_timestamp' });
      await queryInterface.addIndex(AUDIT_LOG_TABLE, ['level'], { name: 'idx_audit_logs_level' });
      await queryInterface.addIndex(AUDIT_LOG_TABLE, ['request_id'], { name: 'idx_audit_logs_request_id' });
      await queryInterface.addIndex(AUDIT_LOG_TABLE, ['action'], { name: 'idx_audit_logs_action' });
    },

    async down(queryInterface) {
      await queryInterface.dropTable(AUDIT_LOG_TABLE).catch(() => {});
    }
  };
}
