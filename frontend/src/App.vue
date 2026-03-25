<template>
  <div class="app-shell">
    <header class="topbar">
      <div class="brand">
        <span class="brand-mark">TS</span>
        <div>
          <strong>TrustSign</strong>
          <p>基于防篡改机制的电子合同系统</p>
        </div>
      </div>

      <nav class="nav">
        <RouterLink
          v-for="item in visibleNavItems"
          :key="item.to"
          :to="item.to"
          class="nav-link"
        >
          {{ item.label }}
        </RouterLink>
      </nav>

      <div class="session-box">
        <template v-if="currentUser">
          <div class="session-user">
            <strong>{{ currentUser.username }}</strong>
            <span>{{ currentUser.role }}</span>
          </div>
          <div class="user-id-box">
            <span>专属 ID</span>
            <strong>{{ currentUser.publicUserId || '生成中' }}</strong>
          </div>
          <button class="logout-btn" @click="handleLogout">退出登录</button>
        </template>
        <RouterLink v-else to="/login" class="login-link">登录 / 注册</RouterLink>
      </div>
    </header>

    <main class="page-container">
      <RouterView />
    </main>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import {
  clearAuthSession,
  getAuthChangedEventName,
  getAuthUser
} from './utils/auth';

const router = useRouter();
const currentUser = ref(getAuthUser());

const navItems = [
  { label: '登录', to: '/login', guestOnly: true },
  { label: '用户工作台', to: '/', authOnly: true },
  { label: '管理员看板', to: '/admin', authOnly: true, adminOnly: true },
  { label: '第三方核验', to: '/verify' }
];

const visibleNavItems = computed(() => {
  return navItems.filter((item) => {
    if (item.guestOnly) {
      return !currentUser.value;
    }

    if (item.authOnly && !currentUser.value) {
      return false;
    }

    if (item.adminOnly && currentUser.value?.role !== 'ADMIN') {
      return false;
    }

    return true;
  });
});

function syncSession() {
  currentUser.value = getAuthUser();
}

function handleLogout() {
  clearAuthSession();
  router.push('/login');
}

onMounted(() => {
  window.addEventListener(getAuthChangedEventName(), syncSession);
});

onBeforeUnmount(() => {
  window.removeEventListener(getAuthChangedEventName(), syncSession);
});
</script>

<style scoped>
.app-shell {
  min-height: 100vh;
  background: linear-gradient(180deg, #eef3f8 0%, #f8fafc 100%);
}

.topbar {
  position: sticky;
  top: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  padding: 16px 24px;
  border-bottom: 1px solid rgba(15, 23, 42, 0.08);
  background: rgba(255, 255, 255, 0.88);
  backdrop-filter: blur(12px);
}

.brand {
  display: flex;
  align-items: center;
  gap: 14px;
}

.brand-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  border-radius: 14px;
  color: #fff;
  font-weight: 700;
  background: linear-gradient(135deg, #0f4c81, #2a7fff);
}

.brand strong {
  display: block;
  color: #0f172a;
  font-size: 18px;
}

.brand p {
  margin: 4px 0 0;
  color: #64748b;
  font-size: 13px;
}

.nav {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}

.nav-link,
.login-link,
.logout-btn {
  padding: 10px 16px;
  border-radius: 999px;
  text-decoration: none;
  font: inherit;
}

.nav-link,
.login-link {
  color: #334155;
  background: rgba(148, 163, 184, 0.12);
}

.nav-link.router-link-active {
  color: #fff;
  background: linear-gradient(135deg, #0f4c81, #2a7fff);
}

.session-box {
  display: flex;
  align-items: center;
  gap: 12px;
}

.session-user,
.user-id-box {
  display: grid;
  gap: 2px;
}

.session-user {
  justify-items: end;
}

.user-id-box {
  padding: 10px 14px;
  border-radius: 18px;
  background: linear-gradient(135deg, #eaf1ff, #ffffff);
}

.session-user strong,
.user-id-box strong {
  color: #0f172a;
}

.session-user span,
.user-id-box span {
  color: #64748b;
  font-size: 12px;
}

.logout-btn {
  cursor: pointer;
  border: none;
  color: #991b1b;
  background: #fee2e2;
}

.page-container {
  min-height: calc(100vh - 75px);
}

@media (max-width: 1080px) {
  .topbar {
    align-items: flex-start;
    flex-direction: column;
  }

  .session-box {
    flex-wrap: wrap;
  }

  .session-user {
    justify-items: start;
  }
}
</style>
