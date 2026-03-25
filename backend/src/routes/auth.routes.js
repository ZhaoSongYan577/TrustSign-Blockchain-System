/**
 * TrustSign 认证路由
 *
 * 对外暴露：
 * - 注册
 * - 登录
 * - 当前用户信息
 * - RSA 密钥对托管
 */

const express = require('express');

const authController = require('../controllers/auth.controller');
const { authenticateRequest } = require('../middlewares/auth.middleware');

const router = express.Router();

router.post('/register', authController.register);
router.post('/login', authController.login);
router.get('/me', authenticateRequest, authController.getMyProfile);
router.post('/key-pair', authenticateRequest, authController.saveMyKeyPair);

module.exports = router;
