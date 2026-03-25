/**
 * TrustSign 第三方核验 API 封装
 *
 * 本文件只负责调用后端的“防篡改校验”接口：
 * POST /api/contracts/:contractId/integrity/verify
 *
 * 页面层可以传入三类载荷：
 * 1. filePath：适用于服务端本地可访问的文件路径
 * 2. rawContent：适用于浏览器读取上传文件内容后再提交
 * 3. hashValue：适用于第三方只拿到摘要值时的快速比对
 */

import { API_BASE_URL, requestJson } from './contract';

/**
 * 执行防篡改校验。
 *
 * 参数说明：
 * - contractId：要核验的合同主键
 * - payload：核验载荷，可包含 rawContent / hashValue / filePath
 */
export async function verifyContractIntegrity(contractId, payload) {
  return requestJson(`${API_BASE_URL}/contracts/${contractId}/integrity/verify`, {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}
