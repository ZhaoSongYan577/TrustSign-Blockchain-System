/**
 * TrustSign 认证与密钥管理服务
 *
 * 本模块统一处理：
 * 1. 用户注册
 * 2. 用户登录
 * 3. JWT 令牌签发
 * 4. 当前登录用户信息读取
 * 5. RSA 密钥对托管，其中私钥会在后端使用 AES-256-GCM 二次加密后再入库
 *
 * 阶段十补充：
 * - publicUserId：对外公开展示的专属 ID，用于合同精准定向分发
 */

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const { User } = require('../models');
const { encrypt, decrypt } = require('../crypto/aes/aes256');
const { hashToHex } = require('../crypto/hash/sha256');

const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

function createServiceError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function getAesSecretKey() {
  return process.env.CONTRACT_AES_KEY || process.env.AES_SECRET_KEY;
}

function normalizeRole(role) {
  const normalizedRole = String(role || 'USER').trim().toUpperCase();

  if (!['USER', 'ADMIN'].includes(normalizedRole)) {
    throw createServiceError('用户角色仅支持 USER 或 ADMIN。');
  }

  return normalizedRole;
}

function buildPublicUserId(userId) {
  return `TSU-${String(userId).padStart(6, '0')}`;
}

async function ensureUserHasPublicUserId(user) {
  if (!user) {
    return user;
  }

  if (user.publicUserId) {
    return user;
  }

  user.publicUserId = buildPublicUserId(user.id);
  await user.save();
  return user;
}

function sanitizeUser(user) {
  const plainUser = typeof user.get === 'function' ? user.get({ plain: true }) : user;

  return {
    id: plainUser.id,
    publicUserId: plainUser.publicUserId,
    username: plainUser.username,
    role: plainUser.role,
    publicKey: plainUser.publicKey,
    keyFingerprint: plainUser.keyFingerprint,
    hasKeyPair: Boolean(plainUser.publicKey && plainUser.encryptedPrivateKey),
    createdAt: plainUser.createdAt,
    updatedAt: plainUser.updatedAt,
    lastLoginAt: plainUser.lastLoginAt
  };
}

function buildAccessToken(user) {
  const jwtSecret = process.env.JWT_SECRET;

  if (!jwtSecret) {
    throw createServiceError('JWT_SECRET 未配置，无法签发登录令牌。', 500);
  }

  return jwt.sign(
    {
      sub: user.id,
      publicUserId: user.publicUserId,
      username: user.username,
      role: user.role
    },
    jwtSecret,
    {
      expiresIn: JWT_EXPIRES_IN
    }
  );
}

async function register(payload = {}) {
  const { username, password, role } = payload;

  if (!username || !String(username).trim()) {
    throw createServiceError('注册时必须提供用户名 username。');
  }

  if (!password || String(password).trim().length < 6) {
    throw createServiceError('注册密码长度不能少于 6 位。');
  }

  const normalizedUsername = String(username).trim();
  const normalizedRole = normalizeRole(role);

  const existingUser = await User.findOne({
    where: {
      username: normalizedUsername
    }
  });

  if (existingUser) {
    throw createServiceError('该用户名已存在，请更换其他用户名。');
  }

  const passwordHash = await bcrypt.hash(String(password), 10);

  const user = await User.create({
    username: normalizedUsername,
    passwordHash,
    role: normalizedRole
  });

  await ensureUserHasPublicUserId(user);

  return {
    token: buildAccessToken(user),
    user: sanitizeUser(user)
  };
}

async function login(payload = {}) {
  const { username, password } = payload;

  if (!username || !String(username).trim()) {
    throw createServiceError('登录时必须提供用户名 username。');
  }

  if (!password) {
    throw createServiceError('登录时必须提供密码 password。');
  }

  const user = await User.findOne({
    where: {
      username: String(username).trim()
    }
  });

  if (!user) {
    throw createServiceError('用户名或密码错误。', 401);
  }

  const passwordMatched = await bcrypt.compare(String(password), user.passwordHash);

  if (!passwordMatched) {
    throw createServiceError('用户名或密码错误。', 401);
  }

  await ensureUserHasPublicUserId(user);
  user.lastLoginAt = new Date();
  await user.save();

  return {
    token: buildAccessToken(user),
    user: sanitizeUser(user)
  };
}

async function getMyProfile(currentUser) {
  if (!currentUser) {
    throw createServiceError('当前未登录。', 401);
  }

  await ensureUserHasPublicUserId(currentUser);
  return sanitizeUser(currentUser);
}

async function saveMyKeyPair(currentUser, payload = {}) {
  const { publicKey, privateKey } = payload;

  if (!currentUser) {
    throw createServiceError('当前未登录，无法保存密钥对。', 401);
  }

  if (!publicKey || !String(publicKey).trim()) {
    throw createServiceError('必须提供 RSA 公钥 publicKey。');
  }

  if (!privateKey || !String(privateKey).trim()) {
    throw createServiceError('必须提供 RSA 私钥 privateKey。');
  }

  await ensureUserHasPublicUserId(currentUser);

  const encryptedPrivateKey = encrypt(String(privateKey).trim(), getAesSecretKey());
  const normalizedPublicKey = String(publicKey).trim();

  currentUser.publicKey = normalizedPublicKey;
  currentUser.encryptedPrivateKey = encryptedPrivateKey.ciphertext;
  currentUser.privateKeyIv = encryptedPrivateKey.iv;
  currentUser.privateKeyAuthTag = encryptedPrivateKey.authTag;
  currentUser.keyEncryptionAlgorithm = encryptedPrivateKey.algorithm;
  currentUser.keyFingerprint = hashToHex(normalizedPublicKey);

  await currentUser.save();

  return sanitizeUser(currentUser);
}

async function getManagedPrivateKeyForUser(currentUser) {
  if (!currentUser) {
    throw createServiceError('当前未登录，无法读取托管私钥。', 401);
  }

  if (
    !currentUser.encryptedPrivateKey ||
    !currentUser.privateKeyIv ||
    !currentUser.privateKeyAuthTag
  ) {
    throw createServiceError('当前用户尚未生成并托管 RSA 密钥对。');
  }

  return decrypt(
    {
      iv: currentUser.privateKeyIv,
      ciphertext: currentUser.encryptedPrivateKey,
      authTag: currentUser.privateKeyAuthTag
    },
    getAesSecretKey()
  );
}

module.exports = {
  register,
  login,
  getMyProfile,
  saveMyKeyPair,
  getManagedPrivateKeyForUser,
  sanitizeUser,
  createServiceError,
  buildPublicUserId,
  ensureUserHasPublicUserId
};
