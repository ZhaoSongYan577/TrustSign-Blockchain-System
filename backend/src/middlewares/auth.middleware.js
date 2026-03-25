/**
 * TrustSign JWT 鉴权中间件
 *
 * 本中间件负责：
 * 1. 从 Authorization: Bearer <token> 中读取令牌
 * 2. 校验 JWT 有效性
 * 3. 读取当前用户记录并挂到 req.user
 * 4. 阶段十补充：确保当前用户存在可对外展示的专属 ID
 */

const jwt = require('jsonwebtoken');

const { User } = require('../models');
const { ensureUserHasPublicUserId } = require('../services/auth.service');

function createAuthError(message, statusCode = 401) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

async function authenticateRequest(req, res, next) {
  try {
    const authorization = req.headers.authorization || '';

    if (!authorization.startsWith('Bearer ')) {
      throw createAuthError('未提供有效的 Bearer 令牌。');
    }

    const token = authorization.slice('Bearer '.length).trim();
    const jwtSecret = process.env.JWT_SECRET;

    if (!jwtSecret) {
      throw createAuthError('JWT_SECRET 未配置，无法校验登录令牌。', 500);
    }

    const decoded = jwt.verify(token, jwtSecret);
    const user = await User.findByPk(decoded.sub);

    if (!user) {
      throw createAuthError('当前登录用户不存在或已被删除。');
    }

    await ensureUserHasPublicUserId(user);
    req.user = user;
    next();
  } catch (error) {
    if (!error.statusCode) {
      error.statusCode = 401;
      error.message = '登录状态无效或已过期，请重新登录。';
    }

    next(error);
  }
}

function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'ADMIN') {
    return next(createAuthError('当前账号没有管理员权限。', 403));
  }

  return next();
}

module.exports = {
  authenticateRequest,
  requireAdmin
};
