/**
 * RSA-SHA256 数字签名工具
 *
 * 签名流程说明：
 * 1. 先准备待签内容（通常为合同正文或其 SHA-256 摘要）
 * 2. 使用私钥进行签名
 * 3. 得到 Base64 编码的签名值
 * 4. 后续由验签方使用公钥验证签名真伪
 *
 * 在电子合同系统中，推荐实践是：
 * - 对“规范化后的合同文本”先求 SHA-256
 * - 再对摘要值进行 RSA 签名
 *
 * 好处：
 * - 摘要长度固定，签名过程更稳定
 * - 内容一旦被篡改，重新计算的摘要就会不同
 * - 验签时能够直接识别合同内容是否被破坏
 */

const crypto = require('crypto');

const DEFAULT_SIGN_ALGORITHM = 'RSA-SHA256';

/**
 * 将签名输入规范化为 Buffer。
 *
 * 支持字符串或 Buffer，便于兼容：
 * - 合同正文字符串
 * - 哈希值字符串
 * - 文件二进制内容
 */
function normalizePayload(payload) {
  if (payload === undefined || payload === null) {
    throw new Error('Signing payload is required.');
  }

  return Buffer.isBuffer(payload) ? payload : Buffer.from(String(payload), 'utf8');
}

/**
 * 使用 RSA 私钥对内容进行签名。
 *
 * 返回 Base64 字符串，便于：
 * - 存储数据库
 * - 通过 JSON 接口传输
 * - 前端展示签名是否存在
 *
 * 说明：
 * 这里使用 Node.js 内置 crypto.sign 接口，算法指定为 RSA-SHA256，
 * 即内部会结合 SHA-256 哈希和 RSA 私钥操作完成签名。
 */
function signPayload(payload, privateKey, algorithm = DEFAULT_SIGN_ALGORITHM) {
  if (!privateKey) {
    throw new Error('Private key is required for RSA signing.');
  }

  const payloadBuffer = normalizePayload(payload);

  const signatureBuffer = crypto.sign(algorithm, payloadBuffer, {
    key: privateKey
  });

  return {
    algorithm,
    signature: signatureBuffer.toString('base64'),
    signedAt: new Date().toISOString()
  };
}

module.exports = {
  DEFAULT_SIGN_ALGORITHM,
  signPayload
};
