<script setup>
import { ref, onMounted, onUnmounted, computed } from 'vue'
import { useRouter } from 'vue-router'
import {
  Document, Plus, Monitor, Search, CopyDocument, SwitchButton,
  User as UserIcon, ChatDotRound, Setting, Tickets, Timer,
  Finished, Refresh
} from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'

const router = useRouter()
const user = ref({})
const rawContractList = ref([])
const stats = ref({ total: 0, pending: 0, signed: 0, active: 0 })
const isLoading = ref(false)
const searchQuery = ref('')
const statusFilter = ref('')
let timer = null

onMounted(() => {
  const userData = localStorage.getItem('user')
  if (!userData) {
    router.push('/')
    return
  }
  user.value = JSON.parse(userData)
  fetchContracts()
  timer = setInterval(fetchContracts, 3000)
})

onUnmounted(() => {
  if (timer) clearInterval(timer)
})

const fetchContracts = async () => {
  if (rawContractList.value.length === 0) isLoading.value = true
  try {
    const res = await fetch('/api/contracts/list', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: user.value.user_id })
    })
    const data = await res.json()
    rawContractList.value = data.contracts
    if(data.stats) stats.value = data.stats
  } catch (error) {
    console.error('获取列表失败')
  } finally {
    isLoading.value = false
  }
}

const handleManualRefresh = () => {
  isLoading.value = true
  fetchContracts()
  ElMessage.success('已刷新最新数据')
}

const filteredContracts = computed(() => {
  return rawContractList.value.filter(item => {
    const matchQuery = item.title.toLowerCase().includes(searchQuery.value.toLowerCase())
    const matchStatus = statusFilter.value ? item.status === statusFilter.value : true
    return matchQuery && matchStatus
  })
})

const copyUserId = () => {
  navigator.clipboard.writeText(user.value.public_id)
  ElMessage.success('已复制商户号: ' + user.value.public_id)
}

const handleLogout = () => {
  ElMessageBox.confirm('确定退出吗?', '提示').then(() => {
    localStorage.clear()
    router.replace('/')
  })
}

const getStatusTag = (status) => {
  const map = { 'draft': 'info', 'pending': 'warning', 'signed': 'primary', 'on_chain': 'success', 'terminated': 'danger', 'fulfilled': 'success' }
  return map[status] || ''
}
const getStatusText = (status) => {
  const map = { 'draft': '草稿', 'pending': '待签署', 'signed': '已签署', 'on_chain': '生效中', 'terminated': '已终止', 'fulfilled': '已履行' }
  return map[status] || status
}
</script>

<template>
  <el-container class="layout-container">
    <el-aside width="220px" class="sidebar">
      <div class="logo-area">
        <div class="logo-icon">TS</div>
        <span class="logo-text">TrustSign</span>
      </div>
      <el-menu default-active="1" class="custom-menu" background-color="#001529" text-color="#a6adb4" active-text-color="#fff">
        <el-menu-item index="1" @click="router.push('/dashboard')">
          <el-icon><Document /></el-icon> <span>合同管理</span>
        </el-menu-item>
        <el-menu-item index="2" @click="router.push('/collaboration')">
          <el-icon><ChatDotRound /></el-icon> <span>协同工作台</span>
        </el-menu-item>
        <el-menu-item index="3" @click="router.push('/verify')">
          <el-icon><Monitor /></el-icon> <span>验真中心</span>
        </el-menu-item>

        <el-menu-item v-if="user.is_admin" index="4" @click="router.push('/admin')" style="color: #F56C6C;">
          <el-icon><Setting /></el-icon> <span>系统管理后台</span>
        </el-menu-item>
      </el-menu>
    </el-aside>

    <el-container>
      <el-header class="header">
        <div class="breadcrumb">工作台 / 仪表盘</div>
        <div class="header-right">
          <el-button class="id-btn" text @click="copyUserId">
            ID: {{ user.public_id }}
            <el-icon class="el-icon--right"><CopyDocument /></el-icon>
          </el-button>

          <el-dropdown trigger="click">
            <div class="avatar-wrapper">
              <el-avatar :size="32" style="background:#409EFF">{{ user.username?.charAt(0).toUpperCase() }}</el-avatar>
              <span class="username">{{ user.username }}</span>
            </div>
            <template #dropdown>
              <el-dropdown-menu>
                <el-dropdown-item :icon="UserIcon" @click="router.push('/profile')">企业中心</el-dropdown-item>
                <el-dropdown-item v-if="user.is_admin" :icon="Setting" @click="router.push('/admin')">进入后台</el-dropdown-item>
                <el-dropdown-item divided :icon="SwitchButton" @click="handleLogout">退出登录</el-dropdown-item>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </el-header>

      <el-main class="main-content">
        <div class="stats-row">
          <div class="stat-card blue">
            <div class="stat-icon"><el-icon><Tickets /></el-icon></div>
            <div class="stat-info">
              <div class="stat-num">{{ stats.total }}</div>
              <div class="stat-label">我的合同总数</div>
            </div>
          </div>
          <div class="stat-card orange">
            <div class="stat-icon"><el-icon><Timer /></el-icon></div>
            <div class="stat-info">
              <div class="stat-num">{{ stats.pending }}</div>
              <div class="stat-label">待我签署/定稿</div>
            </div>
          </div>
          <div class="stat-card green">
            <div class="stat-icon"><el-icon><Finished /></el-icon></div>
            <div class="stat-info">
              <div class="stat-num">{{ stats.active }}</div>
              <div class="stat-label">生效执行中</div>
            </div>
          </div>
          <div class="stat-card purple" @click="router.push('/contracts/create')" style="cursor:pointer">
            <div class="stat-icon"><el-icon><Plus /></el-icon></div>
            <div class="stat-info">
              <div class="stat-label" style="font-size:16px; font-weight:bold">发起新签约</div>
              <div class="stat-label">点击立即起草</div>
            </div>
          </div>
        </div>

        <div class="filter-bar">
          <div class="left-filters">
            <el-input v-model="searchQuery" placeholder="搜索标题..." :prefix-icon="Search" style="width: 240px" />
            <el-select v-model="statusFilter" placeholder="状态筛选" clearable style="width: 120px; margin-left: 10px">
              <el-option label="草稿" value="draft" />
              <el-option label="待签署" value="pending" />
              <el-option label="生效中" value="on_chain" />
              <el-option label="已签署" value="signed" />
            </el-select>
            <el-button :icon="Refresh" circle style="margin-left: 10px;" @click="handleManualRefresh" title="刷新列表"></el-button>
          </div>
          <el-button type="primary" :icon="Plus" @click="router.push('/contracts/create')">起草合同</el-button>
        </div>

        <el-card shadow="never" class="table-card">
          <el-table :data="filteredContracts" style="width: 100%" v-loading="isLoading" empty-text="暂无合同数据">
            <el-table-column prop="id" label="ID" width="80" />
            <el-table-column prop="title" label="合同标题" min-width="200">
               <template #default="scope">
                 <span style="font-weight:500">{{ scope.row.title }}</span>
               </template>
            </el-table-column>
            <el-table-column label="我的角色" width="120">
              <template #default="scope">
                <el-tag effect="plain" :type="scope.row.role.includes('甲方') ? '' : 'warning'">{{ scope.row.role }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column label="状态" width="120">
              <template #default="scope">
                 <el-tag :type="getStatusTag(scope.row.status)" effect="dark">{{ getStatusText(scope.row.status) }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="created_at" label="创建时间" width="160" />
            <el-table-column label="操作" width="120" fixed="right">
              <template #default="scope">
                <el-button link type="primary" @click="router.push(`/contracts/detail/${scope.row.id}`)">查看详情</el-button>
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
.sidebar { background-color: #001529; color: white; }
.logo-area { height: 60px; display: flex; align-items: center; justify-content: center; gap: 10px; border-bottom: 1px solid #002140; }
.logo-icon { width: 32px; height: 32px; background: #409EFF; border-radius: 6px; display: flex; align-items: center; justify-content: center; font-weight: bold; }
.logo-text { font-size: 18px; font-weight: 600; }
.custom-menu { border: none; }
.header { background: white; border-bottom: 1px solid #eee; display: flex; justify-content: space-between; align-items: center; padding: 0 20px; }
.header-right { display: flex; align-items: center; gap: 20px; }
.id-btn { font-family: monospace; color: #666; }
.avatar-wrapper { display: flex; align-items: center; gap: 8px; cursor: pointer; }
.main-content { background-color: #f0f2f5; padding: 24px; }

/* 统计卡片样式 */
.stats-row { display: flex; gap: 20px; margin-bottom: 24px; }
.stat-card { flex: 1; background: white; border-radius: 8px; padding: 20px; display: flex; align-items: center; gap: 15px; box-shadow: 0 2px 12px 0 rgba(0,0,0,0.05); transition: transform 0.2s; }
.stat-card:hover { transform: translateY(-3px); }
.stat-icon { width: 50px; height: 50px; border-radius: 8px; display: flex; align-items: center; justify-content: center; font-size: 24px; color: white; }
.stat-card.blue .stat-icon { background: #409EFF; }
.stat-card.orange .stat-icon { background: #E6A23C; }
.stat-card.green .stat-icon { background: #67C23A; }
.stat-card.purple .stat-icon { background: #909399; }
.stat-num { font-size: 24px; font-weight: bold; color: #303133; }
.stat-label { font-size: 13px; color: #909399; margin-top: 2px; }

.filter-bar { display: flex; justify-content: space-between; margin-bottom: 16px; background: white; padding: 16px; border-radius: 8px; }
.table-card { border-radius: 8px; border: none; }
</style>