/**
 * TrustSign 数据库连接配置
 *
 * 本模块负责两件事：
 * 1. 根据 .env 中的 MySQL 配置创建 Sequelize 实例
 * 2. 在应用启动前确保目标数据库存在，避免第一次运行时因为库不存在而直接失败
 *
 * 设计说明：
 * - 真正的业务表同步在 models/index.js 中完成
 * - 这里仅负责数据库级别的连接与初始化
 */

const mysql = require('mysql2/promise');
const { Sequelize } = require('sequelize');

/**
 * 从环境变量中读取数据库配置。
 *
 * 这样做的目的是：
 * - 让代码不依赖硬编码连接信息
 * - 便于后续切换本地、测试、生产环境
 */
const databaseConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  database: process.env.DB_NAME || 'trustsign',
  username: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || ''
};

/**
 * Sequelize 实例。
 *
 * 当前数据库方言为 mysql。
 * 日志默认关闭，避免联调阶段 SQL 输出过多影响阅读。
 */
const sequelize = new Sequelize(
  databaseConfig.database,
  databaseConfig.username,
  databaseConfig.password,
  {
    host: databaseConfig.host,
    port: databaseConfig.port,
    dialect: 'mysql',
    logging: false,
    timezone: '+08:00',
    define: {
      freezeTableName: true
    }
  }
);

/**
 * 确保数据库存在。
 *
 * 注意：
 * - MySQL 连接数据库时，目标库必须先存在
 * - 因此先用 mysql2 连接到 MySQL 服务本身，再执行 CREATE DATABASE IF NOT EXISTS
 */
async function ensureDatabaseExists() {
  const connection = await mysql.createConnection({
    host: databaseConfig.host,
    port: databaseConfig.port,
    user: databaseConfig.username,
    password: databaseConfig.password,
    multipleStatements: true
  });

  try {
    await connection.query(
      `CREATE DATABASE IF NOT EXISTS \`${databaseConfig.database}\` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`
    );
  } finally {
    await connection.end();
  }
}

module.exports = {
  sequelize,
  databaseConfig,
  ensureDatabaseExists
};
