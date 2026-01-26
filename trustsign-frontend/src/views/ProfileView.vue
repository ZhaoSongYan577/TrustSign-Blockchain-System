<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { User, OfficeBuilding, Wallet, Key } from '@element-plus/icons-vue'

const router = useRouter()
const user = ref({})
const form = ref({
  company_name: ''
})
const isEditing = ref(false)

onMounted(() => {
  const userData = localStorage.getItem('user')
  if (userData) {
    user.value = JSON.parse(userData)
    form.value.company_name = user.value.company_name || user.value.username
  }
})

const copyId = () => {
  navigator.clipboard.writeText(user.value.public_id)
  ElMessage.success('商户号已复制')
}

const handleSave = async () => {
  try {
    const res = await fetch('/api/auth/update_profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user_id: user.value.user_id,
        company_name: form.value.company_name
      })
    })

    if (res.ok) {
      ElMessage.success('保存成功')
      isEditing.value = false
      // 更新本地存储
      user.value.company_name = form.value.company_name
      localStorage.setItem('user', JSON.stringify(user.value))
    }
  } catch (e) {
    ElMessage.error('保存失败')
  }
}
</script>

<template>
  <div class="profile-container">
    <el-card class="profile-card">
      <template #header>
        <div class="card-header">
          <span>🏢 企业/个人中心</span>
          <el-button link @click="router.back()">返回工作台</el-button>
        </div>
      </template>

      <div class="info-section">
        <div class="avatar-box">
          <el-avatar :size="80" style="background:#409EFF; font-size:30px">
            {{ user.username?.charAt(0).toUpperCase() }}
          </el-avatar>
          <h2 class="company-title">{{ user.company_name || '未设置企业名称' }}</h2>
          <el-tag type="info">账号: {{ user.username }}</el-tag>
        </div>

        <el-divider />

        <el-descriptions title="账户详情" :column="1" border>
          <el-descriptions-item>
            <template #label><div class="cell-item"><el-icon><Key /></el-icon> 商户ID (Public ID)</div></template>
            <span class="code-font">{{ user.public_id }}</span>
            <el-button link type="primary" size="small" @click="copyId" style="margin-left:10px">复制</el-button>
          </el-descriptions-item>

          <el-descriptions-item>
            <template #label><div class="cell-item"><el-icon><Wallet /></el-icon> 绑定的钱包地址</div></template>
            <span class="code-font">{{ user.wallet_address }}</span>
          </el-descriptions-item>

          <el-descriptions-item>
            <template #label><div class="cell-item"><el-icon><OfficeBuilding /></el-icon> 企业全称</div></template>
            <div v-if="!isEditing">
              {{ user.company_name }}
              <el-button link type="primary" size="small" @click="isEditing = true">修改</el-button>
            </div>
            <div v-else class="edit-row">
              <el-input v-model="form.company_name" size="small" style="width:200px" />
              <el-button type="success" size="small" @click="handleSave">保存</el-button>
              <el-button link size="small" @click="isEditing = false">取消</el-button>
            </div>
          </el-descriptions-item>
        </el-descriptions>
      </div>
    </el-card>
  </div>
</template>

<style scoped>
.profile-container { padding: 40px; display: flex; justify-content: center; background: #f0f2f5; height: 100vh; }
.profile-card { width: 800px; }
.card-header { display: flex; justify-content: space-between; align-items: center; font-weight: bold; }
.avatar-box { text-align: center; margin-bottom: 30px; }
.company-title { margin: 15px 0 5px; color: #303133; }
.cell-item { display: flex; align-items: center; gap: 5px; }
.code-font { font-family: monospace; color: #666; background: #f4f4f5; padding: 2px 6px; border-radius: 4px; }
.edit-row { display: flex; gap: 10px; align-items: center; }
</style>