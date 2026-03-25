/**
 * TrustSign 前端登录态工具
 *
 * 本文件统一管理浏览器本地的登录会话：
 * 1. 保存 token 和当前用户信息
 * 2. 读取 token 和用户信息
 * 3. 清空登录态
 * 4. 派发全局事件，通知 App.vue 等组件刷新导航状态
 */

const AUTH_STORAGE_KEY = 'trustsign_auth_session';
const AUTH_CHANGED_EVENT = 'trustsign-auth-changed';

function notifyAuthChanged() {
  window.dispatchEvent(new CustomEvent(AUTH_CHANGED_EVENT));
}

function readAuthSession() {
  try {
    const rawValue = window.sessionStorage.getItem(AUTH_STORAGE_KEY);
    return rawValue ? JSON.parse(rawValue) : null;
  } catch (error) {
    window.sessionStorage.removeItem(AUTH_STORAGE_KEY);
    return null;
  }
}

export function getAuthChangedEventName() {
  return AUTH_CHANGED_EVENT;
}

export function getAccessToken() {
  return readAuthSession()?.token || '';
}

export function getAuthUser() {
  return readAuthSession()?.user || null;
}

export function saveAuthSession(token, user) {
  window.sessionStorage.setItem(
    AUTH_STORAGE_KEY,
    JSON.stringify({ token, user })
  );
  notifyAuthChanged();
}

export function updateAuthUser(user) {
  const session = readAuthSession();

  if (!session) {
    return;
  }

  window.sessionStorage.setItem(
    AUTH_STORAGE_KEY,
    JSON.stringify({
      ...session,
      user
    })
  );
  notifyAuthChanged();
}

export function clearAuthSession() {
  window.sessionStorage.removeItem(AUTH_STORAGE_KEY);
  notifyAuthChanged();
}
