<script setup>
import { ref, onMounted, computed } from 'vue'
import { useRouter } from 'vue-router'
import {
  Document, Plus, Refresh, Monitor, Search,
  CopyDocument, SwitchButton, User as UserIcon, ChatDotRound
} from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'

const router = useRouter()
const user = ref({})
const rawContractList = ref([])
const isLoading = ref(false)
const searchQuery = ref('')
const statusFilter = ref('')

onMounted(() => {
  const userData = localStorage.getItem('user')
  if (!userData) {
    ElMessage.error('请先登录')
    router.push('/')
    return
  }
  user.value = JSON.parse(userData)
  fetchContracts()
})

const fetchContracts = async () => {
  isLoading.value = true
  try {
    const res = await fetch('/api/contracts/list', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: user.value.user_id })
    })
    const data = await res.json()
    rawContractList.value = data.contracts
  } catch (error) {
    ElMessage.error('获取列表失败')
  } finally {
    isLoading.value = false
  }
}

const filteredContracts = computed(() => {
  return rawContractList.value.filter(item => {
    const matchQuery = item.title.toLowerCase().includes(searchQuery.value.toLowerCase()) ||
                       item.role.includes(searchQuery.value)
    const matchStatus = statusFilter.value ? item.status === statusFilter.value : true
    return matchQuery && matchStatus
  })
})

const copyUserId = () => {
  if (user.value.public_id) {
    navigator.clipboard.writeText(user.value.public_id)
    ElMessage.success(`已复制商户号: ${user.value.public_id}，快去发给合作伙伴吧！`)
  } else {
    ElMessage.warning('暂无商户号，请重新登录')
  }
}

const handleLogout = () => {
  ElMessageBox.confirm('确定要退出系统吗?', '提示', {
    confirmButtonText: '退出',
    cancelButtonText: '取消',
    type: 'warning',
  }).then(() => {
    localStorage.removeItem('user')
    ElMessage.success('已安全退出')
    router.push('/')
  })
}

const goCreate = () => router.push('/contracts/create')

const getStatusTag = (status) => {
  const map = { 'draft': 'info', 'pending': 'primary', 'signed': 'warning', 'on_chain': 'success' }
  return map[status] || ''
}
const getStatusText = (status) => {
  const map = { 'draft': '草稿', 'pending': '待签署', 'signed': '已签署', 'on_chain': '已存证' }
  return map[status] || status
}
</script>

<template>
  <el-container class="layout-container">
    <el-aside width="240px" class="sidebar">
      <div class="logo-area">
        <div class="logo-icon">TS</div>
        <span class="logo-text">TrustSign</span>
      </div>
      <el-menu default-active="1" class="custom-menu" background-color="#001529" text-color="#a6adb4" active-text-color="#fff">
        <el-menu-item index="1" @click="router.push('/dashboard')">
          <el-icon><Document /></el-icon> <span>合同管理</span>
        </el-menu-item>

        <el-menu-item index="3" @click="router.push('/collaboration')">
          <el-icon><ChatDotRound /></el-icon> <span>协同工作台</span>
        </el-menu-item>

        <el-menu-item index="2">
          <el-icon><Monitor /></el-icon> <span>区块链监控</span>
        </el-menu-item>
      </el-menu>
    </el-aside>

    <el-container>
      <el-header class="header">
        <div class="breadcrumb">工作台 / 合同列表</div>
        <div class="header-right">
          <el-tooltip content="点击复制商户号 (用于接收合同)" placement="bottom">
            <el-button class="id-btn" text @click="copyUserId">
              ID: {{ user.public_id }}
              <el-icon class="el-icon--right"><CopyDocument /></el-icon>
            </el-button>
          </el-tooltip>
          <el-dropdown trigger="click">
            <div class="avatar-wrapper">
              <el-avatar :size="32" style="background:#409EFF">{{ user.username?.charAt(0).toUpperCase() }}</el-avatar>
              <span class="username">{{ user.username }}</span>
            </div>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item :icon="UserIcon" @click="router.push('/profile')">企业中心</el-dropdown-item>
                <el-dropdown-item divided :icon="SwitchButton" @click="handleLogout">退出登录</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </el-header>

      <el-main class="main-content">
        <div class="filter-bar">
          <div class="left-filters">
            <el-input
              v-model="searchQuery"
              placeholder="搜索合同标题..."
              :prefix-icon="Search"
              style="width: 240px"
              clearable
            />
            <el-select v-model="statusFilter" placeholder="所有状态" clearable style="width: 140px; margin-left: 10px">
              <el-option label="草稿" value="draft" />
              <el-option label="待签署" value="pending" />
              <el-option label="已签署" value="signed" />
              <el-option label="已存证" value="on_chain" />
            </el-select>
          </div>
          <div class="right-actions">
            <el-button :icon="Refresh" circle @click="fetchContracts" />
            <el-button type="primary" :icon="Plus" @click="goCreate">起草合同</el-button>
          </div>
        </div>

        <el-card shadow="never" class="table-card">
          <el-table :data="filteredContracts" style="width: 100%" v-loading="isLoading" stripe>
            <el-table-column prop="id" label="ID" width="80" />
            <el-table-column prop="title" label="合同标题" min-width="200" show-overflow-tooltip>
              <template #default="scope">
                <span style="font-weight: 500">{{ scope.row.title }}</span>
              </template>
            </el-table-column>
            <el-table-column prop="role" label="我的角色" width="120">
              <template #default="scope">
                <el-tag effect="plain" :type="scope.row.role.includes('甲方') ? '' : 'warning'">
                  {{ scope.row.role }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="当前状态" width="120">
              <template #default="scope">
                <el-tag :type="getStatusTag(scope.row.status)" effect="dark">
                  {{ getStatusText(scope.row.status) }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="created_at" label="创建时间" width="160" />
            <el-table-column label="操作" width="150" fixed="right">
              <template #default="scope">
                <el-button link type="primary" size="small" @click="router.push(`/contracts/detail/${scope.row.id}`)">
                  详情
                </el-button>
                <el-button
                  v-if="scope.row.status === 'pending' && scope.row.role.includes('乙方')"
                  link
                  type="success"
                  size="small"
                  @click="router.push(`/contracts/detail/${scope.row.id}`)"
                >
                  签署
                </el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </el-main>
    </el-container>
  </el-container>
</template>

<style scoped>
.layout-container { height: 100vh; }
.sidebar { background-color: #001529; color: white; display: flex; flex-direction: column; }
.logo-area { height: 60px; display: flex; align-items: center; justify-content: center; border-bottom: 1px solid #002140; gap: 10px; }
.logo-icon { width: 32px; height: 32px; background: #409EFF; border-radius: 6px; color: white; display: flex; align-items: center; justify-content: center; font-weight: bold; }
.logo-text { font-size: 18px; font-weight: 600; }
.custom-menu { border-right: none; flex: 1; }
.header { background: white; border-bottom: 1px solid #eee; display: flex; align-items: center; justify-content: space-between; padding: 0 24px; box-shadow: 0 1px 4px rgba(0,21,41,0.08); z-index: 10; }
.header-right { display: flex; align-items: center; gap: 20px; }
.id-btn { font-family: monospace; color: #666; }
.avatar-wrapper { display: flex; align-items: center; gap: 8px; cursor: pointer; padding: 4px 8px; border-radius: 4px; transition: background 0.3s; }
.avatar-wrapper:hover { background: #f5f5f5; }
.username { font-size: 14px; color: #333; font-weight: 500; }
.main-content { background-color: #f0f2f5; padding: 24px; }
.filter-bar { display: flex; justify-content: space-between; align-items: center; margin-bottom: 16px; background: white; padding: 16px; border-radius: 8px; }
.table-card { border-radius: 8px; border: none; }
</style>