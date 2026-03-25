/**
 * TrustSign Sequelize 模型总出口
 *
 * 本模块负责：
 * 1. 初始化所有 Sequelize 模型
 * 2. 暴露统一的 syncDatabase 方法
 * 3. 在后端启动时完成建库与建表
 */

const { sequelize, ensureDatabaseExists } = require('../config/database');
const defineUserModel = require('./user.model');
const defineContractModel = require('./contract.model');

const User = defineUserModel(sequelize);
const Contract = defineContractModel(sequelize);

function buildPublicUserId(userId) {
  return `TSU-${String(userId).padStart(6, '0')}`;
}

async function ensureColumnExists(queryInterface, tableName, tableDefinition, columnName, attribute) {
  if (tableDefinition[columnName]) {
    return false;
  }

  await queryInterface.addColumn(tableName, columnName, attribute);
  return true;
}

async function ensureIndexExists(queryInterface, tableName, indexName, indexDefinition) {
  const indexes = await queryInterface.showIndex(tableName);
  const existed = indexes.some((index) => index.name === indexName);

  if (existed) {
    return false;
  }

  await queryInterface.addIndex(tableName, indexDefinition.fields, {
    ...indexDefinition.options,
    name: indexName
  });

  return true;
}

async function ensureLegacySchemaCompatibility() {
  const queryInterface = sequelize.getQueryInterface();
  const userTable = await queryInterface.describeTable('users');
  const contractTable = await queryInterface.describeTable('contracts');

  await ensureColumnExists(queryInterface, 'users', userTable, 'publicUserId', {
    type: 'VARCHAR(32)',
    allowNull: true
  });

  await ensureIndexExists(queryInterface, 'users', 'users_public_user_id_unique', {
    fields: ['publicUserId'],
    options: {
      unique: true
    }
  });

  await ensureColumnExists(queryInterface, 'contracts', contractTable, 'creatorUsername', {
    type: 'VARCHAR(100)',
    allowNull: true
  });
}

async function backfillPublicUserIds() {
  const users = await User.findAll({
    where: {
      publicUserId: null
    },
    order: [['id', 'ASC']]
  });

  for (const user of users) {
    user.publicUserId = buildPublicUserId(user.id);
    await user.save();
  }
}

async function backfillCreatorUsernames() {
  const contracts = await Contract.findAll({
    where: {
      creatorUsername: null
    },
    order: [['id', 'ASC']]
  });

  if (!contracts.length) {
    return;
  }

  const users = await User.findAll({
    attributes: ['username', 'publicUserId']
  });

  const usernameByPublicUserId = new Map(
    users
      .filter((user) => user.publicUserId)
      .map((user) => [String(user.publicUserId), user.username])
  );

  for (const contract of contracts) {
    const creatorUserId = String(contract.creatorUserId || '').trim();

    if (!creatorUserId) {
      continue;
    }

    const creatorUsername =
      usernameByPublicUserId.get(creatorUserId) ||
      (creatorUserId.startsWith('TSU-') ? null : creatorUserId);

    if (!creatorUsername) {
      continue;
    }

    contract.creatorUsername = creatorUsername;
    await contract.save();
  }
}

/**
 * 数据库同步函数。
 *
 * 流程：
 * 1. 确保数据库存在
 * 2. 测试 Sequelize 连接
 * 3. 自动同步表结构
 *
 * 说明：
 * - 当前使用 sync() 即可满足毕业设计阶段自动建表需求
 * - 若后续进入生产环境，建议迁移到 migration 方案
 */
async function syncDatabase() {
  await ensureDatabaseExists();
  await sequelize.authenticate();
  await sequelize.sync();
  await ensureLegacySchemaCompatibility();
  await backfillPublicUserIds();
  await backfillCreatorUsernames();
}

module.exports = {
  sequelize,
  User,
  Contract,
  syncDatabase
};
