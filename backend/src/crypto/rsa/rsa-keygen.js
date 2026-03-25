/**
 * RSA 密钥对生成工具
 *
 * 在 TrustSign 中，RSA 的主要职责是：
 * 1. 为用户生成数字签名所需的公私钥对
 * 2. 私钥用于签名，公钥用于验签
 * 3. 配合 SHA-256 构成“哈希 + 数字签名”的可信签署机制
 *
 * 重要密码学说明：
 * - 推荐密钥长度：2048 位
 * - 公钥编码格式：SPKI（标准公钥格式）
 * - 私钥编码格式：PKCS#8（标准私钥格式）
 *
 * 工程要求：
 * - 公钥可明文存储，用于后续验签
 * - 私钥绝不能明文直接入库
 * - 私钥在保存前应再通过 AES-256-GCM 进行密文保护
 */

const crypto = require('crypto');
const { hashToHex } = require('../hash/sha256');

const DEFAULT_MODULUS_LENGTH = 2048;

/**
 * 生成 RSA 公私钥对。
 *
 * 返回结果：
 * - publicKey：PEM 格式公钥
 * - privateKey：PEM 格式私钥
 * - keyFingerprint：公钥指纹，便于前端展示与后台审计
 *
 * 关于 keyFingerprint：
 * - 这里采用公钥内容的 SHA-256 摘要作为密钥指纹
 * - 指纹可用于识别当前用户正在使用的是哪一把密钥
 * - 适合展示在“密钥管理”页面中
 */
function generateRsaKeyPair(modulusLength = DEFAULT_MODULUS_LENGTH) {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength,
    publicKeyEncoding: {
      type: 'spki',
      format: 'pem'
    },
    privateKeyEncoding: {
      type: 'pkcs8',
      format: 'pem'
    }
  });

  return {
    algorithm: 'RSA',
    modulusLength,
    publicKey,
    privateKey,
    keyFingerprint: hashToHex(publicKey)
  };
}

module.exports = {
  DEFAULT_MODULUS_LENGTH,
  generateRsaKeyPair
};
