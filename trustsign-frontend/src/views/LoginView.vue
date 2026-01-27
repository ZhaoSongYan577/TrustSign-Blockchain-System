<script setup>
import { ref, reactive, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { User, Lock } from '@element-plus/icons-vue'

const router = useRouter()
const isRegister = ref(false)
const isLoading = ref(false)

const form = reactive({
  username: '',
  password: ''
})

onMounted(() => {
  // 🧨 强制清空缓存，防止账号串号或残留旧权限
  localStorage.clear()
  sessionStorage.clear()
  console.log('缓存已强制清理，准备登录新用户')
})

const handleSubmit = async () => {
  if (!form.username || !form.password) {
    ElMessage.warning('请输入账号和密码')
    return
  }

  isLoading.value = true
  const endpoint = isRegister.value ? '/api/auth/register' : '/api/auth/login'

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form)
    })

    const data = await res.json()

    if (res.ok) {
      ElMessage.success(isRegister.value ? '注册成功' : '登录成功')

      // 📦 重新构建用户数据包，确保 is_admin 被保存
      // 注意：如果数据库里是 0，这里保存的就是 0 (False)
      // 如果数据库里是 1，这里保存的就是 1 (True)
      const userData = {
        user_id: data.user_id || data.id,
        username: data.username,
        public_id: data.public_id,
        company_name: data.company_name,
        wallet_address: data.wallet_address || data.bound_wallet,
        is_admin: data.is_admin // 🔥 关键：后端传回来的权限标记
      }

      // 🔒 存入本地存储
      localStorage.setItem('user', JSON.stringify(userData))

      // 强制跳转
      setTimeout(() => {
        router.push('/dashboard')
      }, 500)
    } else {
      ElMessage.error(data.error || '操作失败')
    }
  } catch (error) {
    ElMessage.error('无法连接服务器，请检查后端是否启动')
  } finally {
    isLoading.value = false
  }
}
</script>

<template>
  <div class="login-container">
    <div class="login-card">
      <div class="header">
        <h1>TrustSign</h1>
        <p>区块链电子合同平台</p>
      </div>
      <div class="form-box">
        <el-input
          v-model="form.username"
          size="large"
          :prefix-icon="User"
          placeholder="用户名"
        />
        <el-input
          v-model="form.password"
          size="large"
          :prefix-icon="Lock"
          type="password"
          placeholder="密码"
          style="margin-top: 15px;"
          @keyup.enter="handleSubmit"
        />

        <el-button
          type="primary"
          size="large"
          style="width: 100%; margin-top: 20px;"
          :loading="isLoading"
          @click="handleSubmit"
        >
          {{ isRegister ? '注册并绑定钱包' : '登录' }}
        </el-button>

        <div class="links">
          <el-link type="primary" @click="isRegister = !isRegister">
            {{ isRegister ? '已有账号？去登录' : '没有账号？去注册' }}
          </el-link>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.login-container {
  height: 100vh;
  display: flex;
  justify-content: center;
  align-items: center;
  background: #2d3a4b;
}
.login-card {
  width: 400px;
  padding: 40px;
  background: white;
  border-radius: 8px;
  text-align: center;
  box-shadow: 0 10px 25px rgba(0,0,0,0.05);
}
.header h1 { margin: 0; color: #333; }
.header p { color: #888; margin-bottom: 30px; }
.links { margin-top: 15px; }
</style>