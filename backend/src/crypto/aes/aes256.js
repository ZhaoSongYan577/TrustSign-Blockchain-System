/**
 * AES-256-GCM 对称加密工具
 *
 * 该模块是 TrustSign 系统中“敏感数据密文存储”的核心基础能力。
 * 典型使用场景：
 * 1. 合同核心条款在落库前进行加密。
 * 2. 用户私钥在保存到数据库前进行二次加密保护。
 * 3. 未来也可扩展到身份证号、手机号、住址等敏感字段。
 *
 * 重要密码学说明：
 * - 算法模式：AES-256-GCM
 * - 密钥长度：256 位，即 32 字节
 * - IV（Initialization Vector，初始化向量）推荐长度：12 字节
 * - GCM 模式除了完成加密，还会生成 authTag（认证标签）
 * - authTag 用于校验密文在传输或存储过程中是否被篡改
 *
 * 为什么选 GCM：
 * - 相比传统 CBC 模式，GCM 同时提供机密性与完整性校验
 * - 更适合电子合同这种“既要保密，又要能识别篡改”的业务场景
 */

const crypto = require('crypto');

const AES_256_GCM = 'aes-256-gcm';
const DEFAULT_IV_LENGTH = 12;

/**
 * 将外部传入的密钥标准化为 32 字节 Buffer。
 *
 * 支持三种输入形式：
 * 1. Buffer
 * 2. 32 字节 UTF-8 字符串
 * 3. Base64 / Hex 编码字符串
 *
 * 注意：
 * AES-256 要求密钥必须精确为 32 字节。
 * 若长度不符合要求，必须直接抛错，禁止“自动截断”这类不安全行为。
 */
function normalizeAesKey(secretKey) {
  if (!secretKey) {
    throw new Error('AES secret key is required.');
  }

  if (Buffer.isBuffer(secretKey)) {
    if (secretKey.length !== 32) {
      throw new Error('AES-256 key must be exactly 32 bytes.');
    }

    return secretKey;
  }

  if (typeof secretKey !== 'string') {
    throw new Error('AES secret key must be a Buffer or string.');
  }

  const utf8Buffer = Buffer.from(secretKey, 'utf8');
  if (utf8Buffer.length === 32) {
    return utf8Buffer;
  }

  try {
    const base64Buffer = Buffer.from(secretKey, 'base64');
    if (base64Buffer.length === 32) {
      return base64Buffer;
    }
  } catch (error) {
    /**
     * 此处忽略解析异常，继续尝试其他编码形式。
     * 如果最终均失败，会在函数尾部统一抛出错误。
     */
  }

  try {
    const hexBuffer = Buffer.from(secretKey, 'hex');
    if (hexBuffer.length === 32) {
      return hexBuffer;
    }
  } catch (error) {
    /**
     * 同上，保持向下兼容，最终统一报错。
     */
  }

  throw new Error('Invalid AES-256 key. Expected 32-byte utf8/base64/hex input.');
}

/**
 * 生成安全随机 AES 密钥。
 *
 * 返回值为 Base64 字符串，便于放入环境变量或密钥管理系统。
 * 实际部署时建议：
 * - 由运维安全生成
 * - 存入 .env 或专门的 KMS（Key Management Service）
 * - 严禁硬编码进代码仓库
 */
function generateAesKey() {
  return crypto.randomBytes(32).toString('base64');
}

/**
 * 生成初始化向量（IV）。
 *
 * GCM 模式下推荐使用 12 字节随机 IV：
 * - 这是 NIST 推荐长度
 * - 性能更好
 * - 风险更低
 *
 * 重要原则：
 * 同一把 AES 密钥下，不允许重复使用相同 IV。
 * 因此每次加密都必须随机生成新的 IV，并与密文一同存储。
 */
function generateIv(ivLength = DEFAULT_IV_LENGTH) {
  return crypto.randomBytes(ivLength);
}

/**
 * 对明文进行 AES-256-GCM 加密。
 *
 * 入参：
 * - plaintext：待加密文本，可以是字符串或 Buffer
 * - secretKey：32 字节 AES 密钥
 *
 * 返回值包含：
 * - algorithm：加密算法名称，便于审计与调试
 * - iv：初始化向量，Base64 编码
 * - ciphertext：密文，Base64 编码
 * - authTag：认证标签，Base64 编码
 *
 * 数据库存储建议：
 * - encrypted_content：ciphertext
 * - content_iv：iv
 * - content_auth_tag：authTag
 */
function encrypt(plaintext, secretKey) {
  if (plaintext === undefined || plaintext === null) {
    throw new Error('Plaintext is required for AES encryption.');
  }

  const keyBuffer = normalizeAesKey(secretKey);
  const ivBuffer = generateIv();
  const plaintextBuffer = Buffer.isBuffer(plaintext)
    ? plaintext
    : Buffer.from(String(plaintext), 'utf8');

  const cipher = crypto.createCipheriv(AES_256_GCM, keyBuffer, ivBuffer);
  const encryptedBuffer = Buffer.concat([
    cipher.update(plaintextBuffer),
    cipher.final()
  ]);

  /**
   * GCM 认证标签：
   * 解密时必须提供完全一致的 authTag，否则将抛出认证失败异常。
   * 这正是 GCM 模式能够检测密文是否被篡改的关键机制之一。
   */
  const authTagBuffer = cipher.getAuthTag();

  return {
    algorithm: AES_256_GCM,
    iv: ivBuffer.toString('base64'),
    ciphertext: encryptedBuffer.toString('base64'),
    authTag: authTagBuffer.toString('base64')
  };
}

/**
 * 对 AES-256-GCM 密文进行解密。
 *
 * 注意：
 * - iv、ciphertext、authTag 必须全部来自同一次加密结果
 * - 任意一项被篡改，都会导致解密失败
 *
 * 这也是电子合同系统中“密文存储 + 完整性校验”的重要基础。
 */
function decrypt(payload, secretKey) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Encrypted payload object is required for AES decryption.');
  }

  const { iv, ciphertext, authTag } = payload;

  if (!iv || !ciphertext || !authTag) {
    throw new Error('AES payload must include iv, ciphertext and authTag.');
  }

  const keyBuffer = normalizeAesKey(secretKey);
  const ivBuffer = Buffer.from(iv, 'base64');
  const ciphertextBuffer = Buffer.from(ciphertext, 'base64');
  const authTagBuffer = Buffer.from(authTag, 'base64');

  const decipher = crypto.createDecipheriv(AES_256_GCM, keyBuffer, ivBuffer);
  decipher.setAuthTag(authTagBuffer);

  const decryptedBuffer = Buffer.concat([
    decipher.update(ciphertextBuffer),
    decipher.final()
  ]);

  return decryptedBuffer.toString('utf8');
}

module.exports = {
  AES_256_GCM,
  DEFAULT_IV_LENGTH,
  normalizeAesKey,
  generateAesKey,
  generateIv,
  encrypt,
  decrypt
};
