<template>
  <section class="login-page">
    <!--
      登录页是阶段七新增的认证入口。
      它直接对接后端两个接口：
      1. POST /api/auth/login
      2. POST /api/auth/register
      登录或注册成功后，会把 JWT 和用户资料写入本地会话。
    -->
    <div class="login-shell">
      <aside class="intro-panel">
        <p class="eyebrow">TrustSign Access Portal</p>
        <h1>登录后进入可信签约工作台</h1>
        <p>
          阶段七开始，合同创建、签署、链上锚定都与真实用户身份绑定。
          因此必须先登录，系统才能把合同记录、RSA 密钥和操作审计与具体账号关联起来。
        </p>

        <ul class="feature-list">
          <li>注册普通用户或管理员账号</li>
          <li>登录后自动进入对应视图</li>
          <li>后续可在用户工作台中生成并托管 RSA 密钥对</li>
        </ul>
      </aside>

      <article class="form-panel">
        <div class="mode-switch">
          <button
            :class="['mode-btn', { active: mode === 'login' }]"
            @click="mode = 'login'"
          >
            登录
          </button>
          <button
            :class="['mode-btn', { active: mode === 'register' }]"
            @click="mode = 'register'"
          >
            注册
          </button>
        </div>

        <div class="panel-head">
          <h2>{{ mode === 'login' ? '账号登录' : '新用户注册' }}</h2>
          <p>
            {{ mode === 'login'
              ? '请输入用户名和密码，获取 JWT 登录态。'
              : '注册成功后会立即写入登录态，方便直接进入系统。' }}
          </p>
        </div>

        <p v-if="feedback.message" :class="['feedback', feedback.type]">
          {{ feedback.message }}
        </p>

        <form class="auth-form" @submit.prevent="handleSubmit">
          <label>
            <span>用户名</span>
            <input v-model.trim="form.username" type="text" placeholder="例如：alice" />
          </label>

          <label>
            <span>密码</span>
            <input v-model="form.password" type="password" placeholder="不少于 6 位" />
          </label>

          <label v-if="mode === 'register'">
            <span>账号角色</span>
            <select v-model="form.role">
              <option value="USER">普通用户 USER</option>
              <option value="ADMIN">管理员 ADMIN</option>
            </select>
          </label>

          <button class="primary-btn" :disabled="submitting">
            {{ submitting ? '提交中...' : mode === 'login' ? '立即登录' : '注册并登录' }}
          </button>
        </form>
      </article>
    </div>
  </section>
</template>

<script setup>
/**
 * 登录 / 注册页面
 *
 * 前后端对接流程：
 * 1. 登录 -> 调用 loginUser -> 后端校验密码并签发 JWT
 * 2. 注册 -> 调用 registerUser -> 后端创建用户后直接返回 JWT
 * 3. 成功后调用 saveAuthSession，把 token 与用户信息写入 localStorage
 * 4. 根据角色跳转到用户工作台或管理员看板
 */
import { reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import { loginUser, registerUser } from '../../api/auth';
import { saveAuthSession } from '../../utils/auth';

const route = useRoute();
const router = useRouter();

const mode = ref('login');
const submitting = ref(false);

const feedback = reactive({
  type: 'info',
  message: ''
});

const form = reactive({
  username: '',
  password: '',
  role: 'USER'
});

function setFeedback(message, type = 'info') {
  feedback.message = message;
  feedback.type = type;
}

async function handleSubmit() {
  submitting.value = true;

  try {
    const response = mode.value === 'login'
      ? await loginUser({
          username: form.username,
          password: form.password
        })
      : await registerUser({
          username: form.username,
          password: form.password,
          role: form.role
        });

    const { token, user } = response.data;
    saveAuthSession(token, user);

    setFeedback(mode.value === 'login' ? '登录成功，正在跳转。' : '注册成功，正在跳转。', 'success');

    const redirectPath = typeof route.query.redirect === 'string' ? route.query.redirect : '';

    if (redirectPath) {
      router.push(redirectPath);
      return;
    }

    router.push(user.role === 'ADMIN' ? '/admin' : '/');
  } catch (error) {
    setFeedback(error.message || '认证请求失败。', 'error');
  } finally {
    submitting.value = false;
  }
}
</script>

<style scoped>
.login-page {
  min-height: 100vh;
  padding: 32px;
  background:
    radial-gradient(circle at top left, rgba(70, 132, 255, 0.24), transparent 22%),
    radial-gradient(circle at bottom right, rgba(251, 191, 36, 0.2), transparent 24%),
    linear-gradient(180deg, #f4f8ff 0%, #eef4f8 100%);
}

.login-shell {
  display: grid;
  grid-template-columns: 1.05fr 0.95fr;
  gap: 24px;
  max-width: 1180px;
  margin: 0 auto;
}

.intro-panel,
.form-panel {
  padding: 32px;
  border: 1px solid rgba(15, 23, 42, 0.08);
  border-radius: 28px;
  background: rgba(255, 255, 255, 0.9);
  box-shadow: 0 22px 52px rgba(15, 23, 42, 0.08);
}

.eyebrow {
  margin: 0 0 10px;
  color: #0f5ea8;
  font-size: 12px;
  letter-spacing: 0.18em;
  text-transform: uppercase;
}

.intro-panel h1,
.panel-head h2 {
  margin: 0;
  font-family: Georgia, 'Times New Roman', serif;
}

.intro-panel h1 {
  font-size: clamp(34px, 5vw, 54px);
}

.intro-panel p,
.panel-head p,
.feature-list {
  color: #5b6b7d;
  line-height: 1.7;
}

.feature-list {
  display: grid;
  gap: 12px;
  padding-left: 18px;
  margin-top: 28px;
}

.mode-switch {
  display: inline-flex;
  margin-bottom: 18px;
  padding: 6px;
  border-radius: 999px;
  background: #edf3fb;
}

.mode-btn {
  border: none;
  border-radius: 999px;
  padding: 10px 18px;
  color: #48617d;
  background: transparent;
  cursor: pointer;
}

.mode-btn.active {
  color: white;
  background: linear-gradient(135deg, #0f4c81, #2a7fff);
}

.panel-head {
  margin-bottom: 18px;
}

.auth-form {
  display: grid;
  gap: 16px;
}

label {
  display: grid;
  gap: 8px;
  color: #304055;
}

input,
select,
button {
  font: inherit;
}

input,
select {
  width: 100%;
  padding: 12px 14px;
  border: 1px solid rgba(15, 23, 42, 0.14);
  border-radius: 16px;
  background: #fcfdff;
}

.primary-btn {
  cursor: pointer;
  border: none;
  border-radius: 999px;
  padding: 13px 18px;
  color: white;
  background: linear-gradient(135deg, #0f4c81, #2a7fff);
}

.primary-btn:disabled {
  opacity: 0.7;
  cursor: not-allowed;
}

.feedback {
  margin: 0 0 16px;
  padding: 12px 14px;
  border-radius: 16px;
}

.feedback.success {
  color: #14532d;
  background: #ecfdf3;
}

.feedback.error {
  color: #991b1b;
  background: #fef2f2;
}

@media (max-width: 960px) {
  .login-shell {
    grid-template-columns: 1fr;
  }
}
</style>
