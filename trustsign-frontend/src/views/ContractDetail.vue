<script setup>
import { ref, onMounted, onUnmounted, computed, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  ArrowLeft, Download, EditPen, Document, UploadFilled,
  Refresh, CircleCheck, Lock, Connection, Edit
} from '@element-plus/icons-vue'

const route = useRoute()
const router = useRouter()
const user = ref({})
const contract = ref({})
const attachments = ref([])
const showSignModal = ref(false)
const signLoading = ref(false)
const signaturePad = ref(null)
const isLoading = ref(false)
let timer = null

const statusMap = {
  'draft': { text: '协商中', type: 'info', step: 0 },
  'pending': { text: '定稿待签', type: 'warning', step: 1 },
  'signed': { text: '签署完成', type: 'primary', step: 2 },
  'on_chain': { text: '已生效', type: 'success', step: 3 },
  'terminated': { text: '已终止', type: 'danger', step: 3 }
}

onMounted(() => {
  const u = localStorage.getItem('user')
  if(u) user.value = JSON.parse(u)
  loadData()
  timer = setInterval(() => { loadData(false) }, 3000)
})

onUnmounted(() => {
  if (timer) clearInterval(timer)
})

const loadData = async (showLoading = false) => {
  if(showLoading) isLoading.value = true
  try {
    const res = await fetch(`/api/contracts/${route.params.id}`)
    const data = await res.json()
    contract.value = data
    attachments.value = data.files || []
  } catch(e) {
    console.error(e)
  } finally {
    if(showLoading) isLoading.value = false
  }
}

const handleManualRefresh = () => {
  loadData(true)
  ElMessage.success('状态已刷新')
}

const isMe = (uid) => uid === user.value.user_id
const isCreator = computed(() => isMe(contract.value.user_id))

// 判断“我”是否已经确认了定稿
const iHaveConfirmed = computed(() => {
  if (isMe(contract.value.user_id)) return contract.value.party_a_confirmed
  if (isMe(contract.value.partner_id)) return contract.value.party_b_confirmed
  return false
})

const iHaveSigned = computed(() => {
  if (isMe(contract.value.user_id)) return contract.value.party_a_signed
  if (isMe(contract.value.partner_id)) return contract.value.party_b_signed
  return false
})

// 跳转编辑
const goEdit = () => {
  if (contract.value.status !== 'draft') {
    ElMessage.warning('非协商状态不可编辑')
    return
  }
  // 提示用户
  ElMessageBox.confirm('修改条款将自动撤销双方的“已确认”状态，并通知对方重新审核。继续吗？', '修改提示', {
    confirmButtonText: '去修改',
    cancelButtonText: '取消',
    type: 'warning'
  }).then(() => {
    router.push(`/contracts/create?id=${contract.value.id}`)
  }).catch(()=>{})
}

// 定稿逻辑
const handleFinalize = async () => {
  await ElMessageBox.confirm('确认当前条款内容无误吗？确认后若对方也同意，将进入签署阶段。', '确认定稿', {
    confirmButtonText: '确认无误',
    cancelButtonText: '再看看',
    type: 'success'
  })

  const res = await fetch('/api/contracts/finalize', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({
      contract_id: contract.value.id,
      user_id: user.value.user_id
    })
  })
  if (res.ok) {
    ElMessage.success('已确认条款')
    loadData(true)
  } else {
    const err = await res.json()
    ElMessage.error(err.error || '操作失败')
  }
}

const submitSign = async () => {
  const { isEmpty, data } = signaturePad.value.saveSignature()
  if (isEmpty) return ElMessage.warning('请在空白区域手写签名')

  signLoading.value = true
  try {
    const res = await fetch('/api/contracts/sign', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        contract_id: contract.value.id,
        user_id: user.value.user_id,
        signature: data
      })
    })

    if (res.ok) {
      ElMessage.success('签署成功')
      showSignModal.value = false
      loadData(true)
    } else {
      let errMsg = '签署失败'
      try {
        const err = await res.json()
        errMsg = err.error || errMsg
      } catch (jsonErr) {}
      ElMessage.error(errMsg)
    }
  } catch (e) {
    ElMessage.error('网络请求失败')
  } finally {
    signLoading.value = false
  }
}

const uploadChain = async () => {
  isLoading.value = true
  try {
    const res = await fetch('/api/contracts/upload_chain', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({ contract_id: contract.value.id })
    })
    if (res.ok) {
      ElMessage.success('存证成功，合同正式生效')
      loadData(true)
    }
  } finally {
    isLoading.value = false
  }
}

const handleDownload = async () => {
  const res = await fetch(`/api/contracts/download/${contract.value.id}`)
  if (res.ok) {
    const data = await res.json()
    const fullUrl = `http://127.0.0.1:5000${data.url}`
    window.open(fullUrl, '_blank')
  } else {
    ElMessage.error('证书文件尚未生成，请稍后')
  }
}

const handleUploadSuccess = () => {
  ElMessage.success('附件上传成功')
  loadData(true)
}

const openSign = () => {
  showSignModal.value = true
  nextTick(() => {
    if(signaturePad.value) {
      signaturePad.value.resizeCanvas()
    }
  })
}
</script>

<template>
  <div class="workspace-layout">
    <header class="top-nav">
      <div class="nav-left">
        <el-button link :icon="ArrowLeft" @click="router.back()" class="back-btn"></el-button>
        <div class="contract-info">
          <h1 class="title">{{ contract.title }}</h1>
          <div class="meta">
            <el-tag size="small" effect="plain">ID: {{ contract.id }}</el-tag>
            <span class="sub-text">合作方 ID: {{ isCreator ? contract.partner_id : contract.user_id }}</span>
          </div>
        </div>
      </div>
      <div class="nav-right">
        <el-tag :type="statusMap[contract.status]?.type || 'info'" effect="dark" size="large">
          {{ statusMap[contract.status]?.text || '加载中' }}
        </el-tag>
      </div>
    </header>

    <div class="main-body">
      <div class="left-document">
        <div class="paper-container">
          <div class="paper-content ql-editor" v-html="contract.content"></div>
        </div>
      </div>

      <div class="right-sidebar">

        <div class="sidebar-card">
          <div class="card-header">
            <span class="card-title"><el-icon><Document /></el-icon> 附件管理</span>
          </div>
          <div class="card-body">
            <el-upload
              v-if="contract.status === 'draft'"
              class="upload-box"
              action="/api/contracts/upload_attachment"
              :data="{ contract_id: contract.id }"
              :show-file-list="false"
              :on-success="handleUploadSuccess"
              drag
            >
              <div class="upload-placeholder">
                <el-icon class="upload-icon"><UploadFilled /></el-icon>
                <span>上传附件 (Max 16MB)</span>
              </div>
            </el-upload>

            <div class="file-list">
              <div v-if="attachments.length === 0" class="empty-file">暂无附件</div>
              <div v-for="f in attachments" :key="f.id" class="file-item">
                <el-icon><Document /></el-icon>
                <a :href="'http://127.0.0.1:5000'+f.url" target="_blank" class="file-link">{{ f.name }}</a>
              </div>
            </div>
          </div>
        </div>

        <div class="sidebar-card">
          <div class="card-header">
            <span class="card-title"><el-icon><EditPen /></el-icon> 签署流程</span>
            <el-button link type="primary" size="small" :icon="Refresh" @click="handleManualRefresh">刷新</el-button>
          </div>

          <div class="card-body">
            <el-steps direction="vertical" :active="statusMap[contract.status]?.step" finish-status="success">

              <el-step title="双方定稿">
                <template #description>
                  <div class="step-content">
                    <div class="check-row">
                      <span>甲方确认</span>
                      <el-icon :class="contract.party_a_confirmed ? 'success-text' : 'gray-text'">
                        <CircleCheck />
                      </el-icon>
                    </div>
                    <div class="check-row">
                      <span>乙方确认</span>
                      <el-icon :class="contract.party_b_confirmed ? 'success-text' : 'gray-text'">
                        <CircleCheck />
                      </el-icon>
                    </div>

                    <div v-if="contract.status === 'draft'">

                      <el-button
                        type="primary"
                        plain
                        class="action-btn"
                        :icon="Edit"
                        @click="goEdit"
                        style="margin-bottom: 10px;"
                      >
                        修改/编辑条款
                      </el-button>

                      <el-button
                        v-if="!iHaveConfirmed"
                        type="warning"
                        class="action-btn"
                        :icon="Lock"
                        @click="handleFinalize"
                      >
                        确认当前条款无误
                      </el-button>

                      <el-button
                        v-else
                        type="info"
                        disabled
                        class="action-btn"
                      >
                        已确认，等待对方...
                      </el-button>

                      <div class="wait-text">提示：修改条款将重置双方确认状态</div>
                    </div>
                  </div>
                </template>
              </el-step>

              <el-step title="区块链签署">
                <template #description>
                  <div class="step-content">
                    <div v-if="contract.status === 'pending'">
                      <el-button
                        v-if="!iHaveSigned"
                        type="success"
                        class="action-btn"
                        @click="openSign"
                      >
                        立即签署
                      </el-button>
                      <el-button v-else type="success" disabled plain class="action-btn">
                        <el-icon><CircleCheck /></el-icon> 您已签署
                      </el-button>
                    </div>
                    <div class="sign-status" v-if="contract.status === 'pending'">
                      <small>{{ iHaveSigned ? '等待对方签署...' : '请您签署合同' }}</small>
                    </div>
                  </div>
                </template>
              </el-step>

              <el-step title="合同生效">
                <template #description>
                  <div class="step-content" v-if="contract.status === 'signed' || contract.status === 'on_chain'">
                    <div class="success-banner">
                      <el-icon><CircleCheck /></el-icon> 合同已生效
                    </div>

                    <el-button
                      v-if="contract.status === 'signed'"
                      type="primary"
                      class="action-btn"
                      :loading="isLoading"
                      :icon="Connection"
                      @click="uploadChain"
                    >
                      一键上链存证
                    </el-button>

                    <el-button
                      v-if="contract.status === 'on_chain'"
                      class="black-btn action-btn"
                      :icon="Download"
                      @click="handleDownload"
                    >
                      下载 PDF 存证证书
                    </el-button>

                    <div v-if="contract.tx_hash" class="chain-id">
                      Chain ID: {{ contract.tx_hash.substring(0, 10) }}...
                    </div>
                  </div>
                </template>
              </el-step>

            </el-steps>
          </div>
        </div>

      </div>
    </div>

    <el-dialog
      v-model="showSignModal"
      title="请在下方区域手写签名"
      width="600px"
      destroy-on-close
      append-to-body
    >
      <div class="sign-board-wrapper">
        <VueSignaturePad
          width="100%"
          height="300px"
          ref="signaturePad"
          :options="{ penColor: '#000', backgroundColor: '#fff' }"
        />
      </div>
      <div class="sign-tip">请使用鼠标或触控板书写，书写内容将具有法律效力</div>
      <template #footer>
        <el-button @click="signaturePad.undoSignature()">撤销重写</el-button>
        <el-button type="primary" :loading="signLoading" @click="submitSign">确认提交</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<style scoped>
/* 全局布局 */
.workspace-layout { display: flex; flex-direction: column; height: 100vh; background: #f5f7fa; }

/* 顶部导航 */
.top-nav {
  height: 64px; background: white; border-bottom: 1px solid #e4e7ed;
  display: flex; justify-content: space-between; align-items: center;
  padding: 0 24px; flex-shrink: 0; box-shadow: 0 1px 4px rgba(0,21,41,0.08);
}
.nav-left { display: flex; align-items: center; gap: 16px; }
.back-btn { font-size: 18px; }
.contract-info .title { font-size: 18px; font-weight: 600; margin: 0; line-height: 1.2; }
.contract-info .meta { display: flex; align-items: center; gap: 10px; margin-top: 4px; }
.sub-text { font-size: 12px; color: #909399; }

/* 主体区域 */
.main-body { flex: 1; display: flex; overflow: hidden; padding: 20px; gap: 20px; }

/* 左侧文档 */
.left-document { flex: 1; overflow-y: auto; display: flex; justify-content: center; }
.paper-container {
  width: 100%; max-width: 800px; background: white; min-height: 100%;
  padding: 40px; box-shadow: 0 2px 12px 0 rgba(0,0,0,0.05); border-radius: 4px;
}
.paper-content { font-family: 'Songti SC', serif; line-height: 1.8; color: #333; }

/* 右侧侧边栏 */
.right-sidebar { width: 320px; display: flex; flex-direction: column; gap: 20px; overflow-y: auto; }

/* 卡片通用样式 */
.sidebar-card { background: white; border-radius: 8px; box-shadow: 0 1px 4px rgba(0,0,0,0.05); overflow: hidden; }
.card-header { padding: 12px 16px; border-bottom: 1px solid #f0f2f5; display: flex; justify-content: space-between; align-items: center; }
.card-title { font-weight: 600; font-size: 14px; color: #303133; display: flex; align-items: center; gap: 6px; }
.card-body { padding: 16px; }

/* 附件样式 */
.upload-box :deep(.el-upload-dragger) {
  padding: 20px 10px;
  border: 1px dashed #409EFF;
  background-color: #ecf5ff;
  border-radius: 4px;
}
.upload-placeholder { display: flex; flex-direction: column; align-items: center; color: #409EFF; font-size: 13px; }
.upload-icon { font-size: 20px; margin-bottom: 5px; }
.file-list { margin-top: 15px; }
.empty-file { text-align: center; color: #c0c4cc; font-size: 12px; padding: 10px 0; }
.file-item { display: flex; align-items: center; gap: 6px; font-size: 13px; margin-bottom: 8px; }
.file-link { color: #606266; text-decoration: none; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.file-link:hover { color: #409EFF; text-decoration: underline; }

/* 签署流程样式 */
.step-content { margin-top: 10px; margin-bottom: 20px; }
.check-row { display: flex; justify-content: space-between; font-size: 13px; color: #606266; margin-bottom: 6px; }
.success-text { color: #67C23A; }
.gray-text { color: #DCDFE6; }
.action-btn { width: 100%; margin-top: 10px; font-weight: 500; }
.wait-text { font-size: 12px; color: #909399; margin-top: 8px; text-align: center; }
.sign-status { text-align: center; color: #909399; margin-top: 5px; }

/* 结果样式 */
.success-banner { color: #67C23A; font-weight: bold; font-size: 14px; display: flex; align-items: center; gap: 5px; margin-bottom: 5px; }
.black-btn { background-color: #1a1a1a; border-color: #1a1a1a; color: white; }
.black-btn:hover { background-color: #333; border-color: #333; color: white; }
.chain-id { font-family: monospace; font-size: 10px; color: #909399; margin-top: 8px; word-break: break-all; text-align: center; }

/* 签名板样式 */
.sign-board-wrapper { border: 2px dashed #dcdfe6; border-radius: 4px; overflow: hidden; background: #fff; }
.sign-tip { text-align: center; font-size: 12px; color: #909399; margin-top: 10px; }
</style>