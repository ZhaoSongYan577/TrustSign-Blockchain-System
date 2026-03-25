/**
 * TrustSign 后端应用主入口（不直接监听端口）
 *
 * 设计说明：
 * 1. app.js 负责创建并配置 Express 应用实例。
 * 2. server.js 负责真正启动 HTTP 服务。
 * 3. 阶段七开始，新增认证路由与 MySQL 持久化能力。
 */

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

const authRoutes = require('./routes/auth.routes');
const contractRoutes = require('./routes/contract.routes');

const app = express();

app.use(helmet());
app.use(cors());
app.use(morgan('dev'));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

app.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'TrustSign backend is running.',
    timestamp: new Date().toISOString()
  });
});

app.get('/api', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'TrustSign API base endpoint.',
    modules: [
      'authentication',
      'contract',
      'signature',
      'verification',
      'administration'
    ]
  });
});

/**
 * 认证与合同业务路由。
 */
app.use('/api/auth', authRoutes);
app.use('/api/contracts', contractRoutes);

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Requested resource was not found.',
    path: req.originalUrl
  });
});

app.use((err, req, res, next) => {
  console.error('[TrustSign][GlobalError]', err);

  res.status(err.statusCode || 500).json({
    success: false,
    message: err.message || 'Internal server error.',
    ...(process.env.NODE_ENV !== 'production' ? { stack: err.stack } : {})
  });
});

module.exports = app;
