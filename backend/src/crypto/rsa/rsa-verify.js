/**
 * RSA-SHA256 验签工具
 *
 * 核验目标：
 * 1. 判断签名是否由对应私钥生成
 * 2. 判断签名对应的原始内容是否被篡改
 *
 * 核验结论：
 * - true：签名可信，且原始内容与签名匹配
 * - false：签名无效，或者原始内容已发生变化
 *
 * 这正是 TrustSign 第三方核验页面的核心技术基础之一。
 */

const crypto = require('crypto');

const DEFAULT_VERIFY_ALGORITHM = 'RSA-SHA256';

/**
 * 与签名模块保持一致，先将待验内容规范化为 Buffer。
 */
function normalizePayload(payload) {
  if (payload === undefined || payload === null) {
    throw new Error('Verification payload is required.');
  }

  return Buffer.isBuffer(payload) ? payload : Buffer.from(String(payload), 'utf8');
}

/**
 * 使用 RSA 公钥验证签名。
 *
 * 入参说明：
 * - payload：原始内容或摘要内容
 * - signature：Base64 编码签名值
 * - publicKey：PEM 格式公钥
 *
 * 注意：
 * 验签阶段必须保证 payload 的处理方式与签名阶段完全一致。
 * 例如签名时若使用的是“合同 SHA-256 摘要字符串”，
 * 那么验签时也必须传入同样格式的摘要字符串，不能直接传入原始合同文本。
 */
function verifySignature(payload, signature, publicKey, algorithm = DEFAULT_VERIFY_ALGORITHM) {
  if (!signature) {
    throw new Error('Signature is required for RSA verification.');
  }

  if (!publicKey) {
    throw new Error('Public key is required for RSA verification.');
  }

  const payloadBuffer = normalizePayload(payload);
  const signatureBuffer = Buffer.from(signature, 'base64');

  const isValid = crypto.verify(algorithm, payloadBuffer, {
    key: publicKey
  }, signatureBuffer);

  return {
    algorithm,
    verified: isValid,
    verifiedAt: new Date().toISOString()
  };
}

module.exports = {
  DEFAULT_VERIFY_ALGORITHM,
  verifySignature
};
