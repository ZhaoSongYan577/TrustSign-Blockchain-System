import { createRouter, createWebHistory } from 'vue-router';

import LoginView from '../views/auth/Login.vue';
import UserDashboard from '../views/user/UserDashboard.vue';
import AdminDashboard from '../views/admin/AdminDashboard.vue';
import VerificationPage from '../views/verify/VerificationPage.vue';
import { getAccessToken, getAuthUser } from '../utils/auth';

/**
 * 前端路由配置
 *
 * 阶段七新增登录守卫：
 * 1. `/login`：游客页，已登录用户会被自动重定向
 * 2. `/`：普通用户工作台，需要登录
 * 3. `/admin`：管理员看板，需要登录且要求 ADMIN 角色
 * 4. `/verify`：第三方核验页，保持公开可访问
 */
const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/login',
      name: 'login',
      component: LoginView,
      meta: {
        guestOnly: true
      }
    },
    {
      path: '/',
      name: 'user-dashboard',
      component: UserDashboard,
      meta: {
        requiresAuth: true
      }
    },
    {
      path: '/admin',
      name: 'admin-dashboard',
      component: AdminDashboard,
      meta: {
        requiresAuth: true,
        requiresAdmin: true
      }
    },
    {
      path: '/verify',
      name: 'verification-page',
      component: VerificationPage
    }
  ],
  scrollBehavior() {
    return { top: 0 };
  }
});

router.beforeEach((to) => {
  const token = getAccessToken();
  const currentUser = getAuthUser();

  if (to.meta.requiresAuth && !token) {
    return {
      name: 'login',
      query: {
        redirect: to.fullPath
      }
    };
  }

  if (to.meta.requiresAdmin && currentUser?.role !== 'ADMIN') {
    return token
      ? { name: 'user-dashboard' }
      : {
          name: 'login',
          query: {
            redirect: to.fullPath
          }
        };
  }

  if (to.meta.guestOnly && token) {
    return currentUser?.role === 'ADMIN'
      ? { name: 'admin-dashboard' }
      : { name: 'user-dashboard' };
  }

  return true;
});

export default router;
