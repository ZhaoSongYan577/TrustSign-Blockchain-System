/**
 * TrustSign 服务启动文件
 *
 * 阶段七开始，服务启动前会先执行数据库初始化：
 * 1. 自动建库（如果不存在）
 * 2. 自动同步表结构
 * 3. 然后再启动 HTTP 服务
 */

const dotenv = require('dotenv');

dotenv.config();

const app = require('./app');
const { syncDatabase } = require('./models');

const PORT = process.env.PORT || 3000;

async function startServer() {
  try {
    await syncDatabase();

    app.listen(PORT, () => {
      console.log(`[TrustSign] Backend server started on port ${PORT}`);
    });
  } catch (error) {
    console.error('[TrustSign] Failed to start backend server.', error);
    process.exit(1);
  }
}

startServer();
