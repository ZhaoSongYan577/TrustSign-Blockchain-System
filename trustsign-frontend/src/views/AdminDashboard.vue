<script setup>
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import { DataLine, User, Files, Warning, Trophy } from '@element-plus/icons-vue'

const router = useRouter()
const user = ref({})
const stats = ref({ status_dist: {} })
const userList = ref([])
const contractList = ref([])
const activeTab = ref('overview')

onMounted(() => {
  const u = localStorage.getItem('user')
  if (!u) return router.push('/')
  user.value = JSON.parse(u)

  if (!user.value.is_admin && user.value.username !== 'admin') {
     ElMessage.warning('非管理员模式，仅供浏览')
  }

  fetchStats()
})

const fetchStats = async () => {
  try {
    const res = await fetch('/api/admin/stats', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({ user_id: user.value.user_id })
    })
    if(res.ok) stats.value = await res.json()
  } catch(e) {}
}

const loadUsers = async () => {
  const res = await fetch('/api/admin/users', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({ user_id: user.value.user_id })
  })
  userList.value = await res.json()
}

const loadContracts = async () => {
  const res = await fetch('/api/admin/contracts', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({ user_id: user.value.user_id })
  })
  contractList.value = await res.json()
}

const handleTabChange = (tab) => {
  if(tab.paneName === 'users') loadUsers()
  if(tab.paneName === 'contracts') loadContracts()
}

const viewContract = (id) => router.push(`/contracts/detail/${id}`)

// 🔥 核心新功能：提升管理员
const promoteUser = async (username) => {
  await ElMessageBox.confirm(`确定要将 ${username} 设为管理员吗?`, '权限变更')
  const res = await fetch('/api/admin/promote', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({ username, secret_key: 'admin123' })
  })
  if (res.ok) {
    ElMessage.success('操作成功')
    loadUsers()
  } else {
    ElMessage.error('操作失败')
  }
}
</script>

<template>
  <div class="admin-page">
    <div class="sidebar">
      <div class="logo">TrustSign Admin</div>
      <el-menu default-active="1" background-color="#1f2d3d" text-color="#fff" active-text-color="#409EFF">
        <el-menu-item index="1"><el-icon><DataLine /></el-icon>数据概览</el-menu-item>
        <el-menu-item index="2" @click="router.push('/dashboard')"><el-icon><Files /></el-icon>返回前台</el-menu-item>
      </el-menu>
    </div>

    <div class="main">
      <div class="header">
        <h2>系统管理后台</h2>
        <div class="user-info">
          <el-tag v-if="user.is_admin" type="danger">超级管理员</el-tag>
          <span style="margin-left:10px">{{ user.username }}</span>
        </div>
      </div>

      <el-tabs v-model="activeTab" class="content-tabs" @tab-click="handleTabChange">

        <el-tab-pane label="数据概览" name="overview">
          <div class="cards-row">
            <el-card shadow="hover" class="stat-card">
              <template #header>注册用户数</template>
              <div class="big-num">{{ stats.total_users || 0 }}</div>
            </el-card>
            <el-card shadow="hover" class="stat-card">
              <template #header>累计合同数</template>
              <div class="big-num">{{ stats.total_contracts || 0 }}</div>
            </el-card>
            <el-card shadow="hover" class="stat-card green">
              <template #header>已上链存证</template>
              <div class="big-num">{{ stats.status_dist?.on_chain || 0 }}</div>
            </el-card>
            <el-card shadow="hover" class="stat-card red">
              <template #header>异常/终止</template>
              <div class="big-num">{{ stats.status_dist?.terminated || 0 }}</div>
            </el-card>
          </div>
        </el-tab-pane>

        <el-tab-pane label="用户管理" name="users">
          <el-table :data="userList" stripe style="width: 100%">
            <el-table-column prop="id" label="ID" width="80" />
            <el-table-column prop="username" label="用户名" />
            <el-table-column prop="company_name" label="企业名称" />
            <el-table-column prop="public_id" label="商户号" />
            <el-table-column label="身份">
              <template #default="scope">
                <el-tag v-if="scope.row.is_admin" type="danger">管理员</el-tag>
                <el-tag v-else>普通用户</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作">
              <template #default="scope">
                <el-button
                  v-if="!scope.row.is_admin"
                  type="warning"
                  size="small"
                  :icon="Trophy"
                  @click="promoteUser(scope.row.username)"
                >
                  设为管理员
                </el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>

        <el-tab-pane label="合同审计" name="contracts">
          <el-table :data="contractList" stripe style="width: 100%">
            <el-table-column prop="id" label="ID" width="80" />
            <el-table-column prop="title" label="标题" />
            <el-table-column prop="owner" label="发起方" />
            <el-table-column prop="partner" label="签署方" />
            <el-table-column prop="status" label="当前状态">
              <template #default="scope">
                <el-tag size="small">{{ scope.row.status }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="操作">
              <template #default="scope">
                <el-button link type="primary" size="small" @click="viewContract(scope.row.id)">
                  管控
                </el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>

      </el-tabs>
    </div>
  </div>
</template>

<style scoped>
.admin-page { display: flex; height: 100vh; background: #f0f2f5; }
.sidebar { width: 220px; background: #1f2d3d; color: white; display: flex; flex-direction: column; }
.logo { height: 60px; line-height: 60px; text-align: center; font-size: 20px; font-weight: bold; background: #15202b; }
.main { flex: 1; display: flex; flex-direction: column; }
.header { height: 60px; background: white; padding: 0 20px; display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #ddd; }
.content-tabs { padding: 20px; flex: 1; overflow-y: auto; }
.cards-row { display: flex; gap: 20px; margin-bottom: 20px; }
.stat-card { flex: 1; text-align: center; }
.big-num { font-size: 32px; font-weight: bold; margin-top: 10px; color: #409EFF; }
.stat-card.green .big-num { color: #67C23A; }
.stat-card.red .big-num { color: #F56C6C; }
</style>