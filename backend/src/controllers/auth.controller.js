/**
 * TrustSign 认证控制器
 *
 * 控制器只负责：
 * 1. 接收前端登录 / 注册 / 密钥上传请求
 * 2. 调用认证服务层
 * 3. 输出统一 JSON 响应
 */

const authService = require('../services/auth.service');

async function register(req, res, next) {
  try {
    const result = await authService.register(req.body);

    res.status(201).json({
      success: true,
      message: '注册成功。',
      data: result
    });
  } catch (error) {
    next(error);
  }
}

async function login(req, res, next) {
  try {
    const result = await authService.login(req.body);

    res.status(200).json({
      success: true,
      message: '登录成功。',
      data: result
    });
  } catch (error) {
    next(error);
  }
}

async function getMyProfile(req, res, next) {
  try {
    const user = await authService.getMyProfile(req.user);

    res.status(200).json({
      success: true,
      message: '当前用户信息获取成功。',
      data: user
    });
  } catch (error) {
    next(error);
  }
}

async function saveMyKeyPair(req, res, next) {
  try {
    const user = await authService.saveMyKeyPair(req.user, req.body);

    res.status(200).json({
      success: true,
      message: 'RSA 密钥对保存成功。',
      data: user
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  register,
  login,
  getMyProfile,
  saveMyKeyPair
};
