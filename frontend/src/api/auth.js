/**
 * TrustSign 认证 API 封装
 *
 * 本文件负责连接阶段七新增的后端认证接口：
 * - POST /api/auth/register
 * - POST /api/auth/login
 * - GET  /api/auth/me
 * - POST /api/auth/key-pair
 */

import { API_BASE_URL, requestJson } from './contract';

export async function registerUser(payload) {
  return requestJson(`${API_BASE_URL}/auth/register`, {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function loginUser(payload) {
  return requestJson(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function getMyProfile() {
  return requestJson(`${API_BASE_URL}/auth/me`);
}

/**
 * 上传并托管 RSA 密钥对。
 *
 * 前端负责在浏览器生成密钥对并把公钥/私钥 PEM 提交给后端，
 * 后端会对私钥进行 AES-256-GCM 二次加密后再写入数据库。
 */
export async function saveMyKeyPair(payload) {
  return requestJson(`${API_BASE_URL}/auth/key-pair`, {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}
