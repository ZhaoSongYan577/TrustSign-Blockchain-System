<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { User, Lock, Wallet, ArrowRight } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'

const router = useRouter()
const isLoginMode = ref(true)
const isLoading = ref(false)

// 表单数据
const form = ref({
  username: '',
  password: ''
})

// 提交处理
const handleSubmit = async () => {
  if (!form.value.username || !form.value.password) {
    ElMessage.warning('请填写完整的账号和密码')
    return
  }

  isLoading.value = true
  const endpoint = isLoginMode.value ? '/api/auth/login' : '/api/auth/register'

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form.value)
    })
    const data = await res.json()

    if (!res.ok) throw new Error(data.error || '操作失败')

    if (isLoginMode.value) {
      // 登录成功
      localStorage.setItem('user', JSON.stringify(data))
      ElMessage.success('登录成功，正在进入系统...')
      setTimeout(() => router.push('/dashboard'), 1000)
    } else {
      // 注册成功
      ElMessage.success(`注册成功！已绑定链上钱包：${data.bound_wallet.substring(0, 10)}...`)
      // 稍微延迟后切换到登录
      setTimeout(() => {
        isLoginMode.value = true
        form.value.password = ''
      }, 1500)
    }
  } catch (error) {
    ElMessage.error(error.message)
  } finally {
    isLoading.value = false
  }
}
</script>

<template>
  <div class="login-container">
    <div class="login-content">
      <div class="brand-section">
        <div class="logo-area">
          <el-icon :size="60" color="#fff"><Wallet /></el-icon>
          <h1>TrustSign</h1>
        </div>
        <p class="slogan">基于区块链的<br>可信电子合同平台</p>
        <ul class="features">
          <li><el-icon><Check /></el-icon> 司法级存证</li>
          <li><el-icon><Check /></el-icon> 防篡改哈希</li>
          <li><el-icon><Check /></el-icon> 全程追溯</li>
        </ul>
      </div>

      <div class="form-section">
        <h2>{{ isLoginMode ? '欢迎回来' : '创建账户' }}</h2>
        <p class="sub-title">{{ isLoginMode ? '请登录您的管理账户' : '注册即刻绑定以太坊钱包' }}</p>

        <el-form size="large" class="login-form">
          <el-form-item>
            <el-input
              v-model="form.username"
              placeholder="用户名 / 企业ID"
              :prefix-icon="User"
            />
          </el-form-item>

          <el-form-item>
            <el-input
              v-model="form.password"
              type="password"
              placeholder="请输入密码"
              :prefix-icon="Lock"
              show-password
            />
          </el-form-item>

          <el-button
            type="primary"
            class="submit-btn"
            :loading="isLoading"
            @click="handleSubmit"
            round
          >
            {{ isLoginMode ? '立即登录' : '注册并绑定' }}
            <el-icon class="el-icon--right"><ArrowRight /></el-icon>
          </el-button>
        </el-form>

        <div class="footer-links">
          <span v-if="isLoginMode">
            还没有账号？ <el-link type="primary" @click="isLoginMode = false">立即注册</el-link>
          </span>
          <span v-else>
            已有账号？ <el-link type="primary" @click="isLoginMode = true">去登录</el-link>
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.login-container {
  height: 100vh;
  width: 100vw;
  background: linear-gradient(135deg, #2b32b2 0%, #1488cc 100%);
  display: flex;
  justify-content: center;
  align-items: center;
}

.login-content {
  width: 900px;
  height: 550px;
  background: #fff;
  border-radius: 20px;
  box-shadow: 0 20px 50px rgba(0,0,0,0.3);
  display: flex;
  overflow: hidden;
}

/* 左侧品牌区 */
.brand-section {
  width: 45%;
  background: linear-gradient(to bottom right, #3a7bd5, #00d2ff);
  padding: 60px 40px;
  color: white;
  display: flex;
  flex-direction: column;
  justify-content: center;
  position: relative;
}

.brand-section::after {
  content: '';
  position: absolute;
  top: -50px;
  left: -50px;
  width: 200px;
  height: 200px;
  background: rgba(255,255,255,0.1);
  border-radius: 50%;
}

.logo-area { display: flex; align-items: center; gap: 15px; margin-bottom: 20px; }
.logo-area h1 { font-size: 2.5em; font-weight: bold; margin: 0; }
.slogan { font-size: 1.5em; line-height: 1.4; opacity: 0.9; margin-bottom: 40px; }

.features { list-style: none; padding: 0; }
.features li { margin: 15px 0; font-size: 1.1em; display: flex; align-items: center; gap: 10px; }

/* 右侧表单区 */
.form-section {
  flex: 1;
  padding: 60px;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.form-section h2 { font-size: 2em; color: #333; margin-bottom: 10px; }
.sub-title { color: #999; margin-bottom: 40px; }

.submit-btn { width: 100%; height: 50px; font-size: 1.1em; margin-top: 10px; }

.footer-links { margin-top: 30px; text-align: center; color: #666; font-size: 0.9em; }
</style>