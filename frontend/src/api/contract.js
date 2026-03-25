/**
 * TrustSign 合同 API 封装
 *
 * 阶段十新增：
 * - rejectContract：签署人拒签/退回
 */

import { getAccessToken } from '../utils/auth';

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api';

function buildQueryString(params = {}) {
  const searchParams = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      searchParams.append(key, value);
    }
  });

  const queryString = searchParams.toString();
  return queryString ? `?${queryString}` : '';
}

export async function requestJson(url, options = {}) {
  const accessToken = getAccessToken();

  const response = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...(options.headers || {})
    },
    ...options
  });

  const data = await response.json().catch(() => ({
    success: false,
    message: '后端返回了无法解析的 JSON 数据。'
  }));

  if (!response.ok || data.success === false) {
    throw new Error(data.message || '请求失败，请稍后重试。');
  }

  return data;
}

async function requestBlob(url, options = {}) {
  const accessToken = getAccessToken();

  const response = await fetch(url, {
    headers: {
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...(options.headers || {})
    },
    ...options
  });

  if (!response.ok) {
    let message = '文件下载失败，请稍后重试。';

    try {
      const errorPayload = await response.json();
      message = errorPayload.message || message;
    } catch (error) {
      /**
       * 忽略 JSON 解析失败，保留默认错误文案。
       */
    }

    throw new Error(message);
  }

  const blob = await response.blob();
  const contentDisposition = response.headers.get('content-disposition') || '';
  const matched = contentDisposition.match(/filename="?([^";]+)"?/i);
  const fileName = matched ? decodeURIComponent(matched[1]) : 'TrustSign-Certificate.pdf';

  return {
    blob,
    fileName
  };
}

export async function getContractList(params = {}) {
  return requestJson(`${API_BASE_URL}/contracts${buildQueryString(params)}`);
}

export async function getContractDetail(contractId) {
  return requestJson(`${API_BASE_URL}/contracts/${contractId}`);
}

export async function createContractDraft(payload) {
  return requestJson(`${API_BASE_URL}/contracts`, {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function submitContractForSign(contractId, payload = {}) {
  return requestJson(`${API_BASE_URL}/contracts/${contractId}/submit`, {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function signContract(contractId, payload = {}) {
  return requestJson(`${API_BASE_URL}/contracts/${contractId}/sign`, {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function rejectContract(contractId, payload = {}) {
  return requestJson(`${API_BASE_URL}/contracts/${contractId}/reject`, {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function anchorContractOnChain(contractId, payload = {}) {
  return requestJson(`${API_BASE_URL}/contracts/${contractId}/on-chain`, {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function revokeContract(contractId, payload) {
  return requestJson(`${API_BASE_URL}/contracts/${contractId}/revoke`, {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function terminateContract(contractId, payload) {
  return requestJson(`${API_BASE_URL}/contracts/${contractId}/terminate`, {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function fulfillContract(contractId, payload) {
  return requestJson(`${API_BASE_URL}/contracts/${contractId}/fulfill`, {
    method: 'POST',
    body: JSON.stringify(payload)
  });
}

export async function downloadContractCertificate(contractId) {
  return requestBlob(`${API_BASE_URL}/contracts/${contractId}/certificate`);
}
