/**
 * SHA-256 哈希工具
 *
 * 该模块用于构建 TrustSign 系统中的“哈希存证”能力。
 * 典型用途：
 * 1. 对合同正文或规范化后的合同文本计算摘要
 * 2. 生成第三方核验时使用的指纹值
 * 3. 配合 RSA 签名形成“先摘要、后签名”的标准签署流程
 *
 * 重要说明：
 * - SHA-256 属于单向哈希算法
 * - 其目标不是“加密后再解密”，而是“生成不可逆摘要”
 * - 同一内容生成的摘要应保持一致
 * - 内容只要发生一个字符变化，摘要就会显著变化
 *
 * 这正是其在防篡改场景中的核心价值。
 */

const crypto = require('crypto');

const SHA_256 = 'sha256';

/**
 * 将输入规范化为 Buffer。
 *
 * 支持字符串和 Buffer 两种形式，便于：
 * - 合同文本哈希
 * - 文件二进制内容哈希
 * - 公钥内容指纹计算
 */
function normalizeInput(input) {
  if (input === undefined || input === null) {
    throw new Error('Hash input is required.');
  }

  return Buffer.isBuffer(input) ? input : Buffer.from(String(input), 'utf8');
}

/**
 * 计算 SHA-256 十六进制摘要。
 *
 * 常用于：
 * - 数据库存储
 * - 页面展示
 * - 第三方核验比对
 */
function hashToHex(input) {
  return crypto.createHash(SHA_256).update(normalizeInput(input)).digest('hex');
}

/**
 * 计算 SHA-256 Base64 摘要。
 *
 * 适用于：
 * - 与其他系统接口交互
 * - 某些需要更短展示形式的场景
 */
function hashToBase64(input) {
  return crypto.createHash(SHA_256).update(normalizeInput(input)).digest('base64');
}

/**
 * 生成统一格式的摘要结果对象。
 *
 * 这样做的目的是：
 * - 保持 Service 层调用风格一致
 * - 便于记录算法名、摘要值、生成时间
 * - 后续扩展到 SM3 等国密算法时也更方便
 */
function createHashProof(input) {
  return {
    algorithm: SHA_256,
    hashHex: hashToHex(input),
    hashBase64: hashToBase64(input),
    generatedAt: new Date().toISOString()
  };
}

module.exports = {
  SHA_256,
  hashToHex,
  hashToBase64,
  createHashProof
};
