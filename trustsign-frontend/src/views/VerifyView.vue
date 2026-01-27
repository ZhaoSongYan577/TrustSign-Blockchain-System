<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { UploadFilled, CircleCheck, CircleClose, Loading } from '@element-plus/icons-vue'

const router = useRouter()
const verifyResult = ref(null)
const isLoading = ref(false)

const handleUpload = async (options) => {
  const { file } = options
  const formData = new FormData()
  formData.append('file', file)

  isLoading.value = true
  verifyResult.value = null

  // 模拟一个“正在连接节点”的延迟感，增加仪式感
  setTimeout(async () => {
    try {
      const res = await fetch('/api/contracts/verify_file', {
        method: 'POST',
        body: formData
      })
      const data = await res.json()
      verifyResult.value = data
    } catch (e) {
      verifyResult.value = { valid: false, message: '网络连接失败' }
    } finally {
      isLoading.value = false
    }
  }, 1500)
}
</script>

<template>
  <div class="verify-page">
    <div class="nav-bar">
      <div class="brand" @click="router.push('/')">TrustSign <span>Verifier</span></div>
      <el-button class="login-btn" round @click="router.push('/')">登录系统</el-button>
    </div>

    <div class="center-box">
      <h1 class="main-title">区块链电子合同验真</h1>
      <p class="sub-title">独立第三方验证 · Ganache 私有链 · SHA-256 哈希比对</p>

      <div class="upload-container">
        <el-upload
          class="upload-dragger"
          drag
          action=""
          :http-request="handleUpload"
          :show-file-list="false"
        >
          <el-icon class="el-icon--upload"><UploadFilled /></el-icon>
          <div class="el-upload__text">
            将 PDF 合同拖拽至此，或 <em>点击上传</em>
          </div>
        </el-upload>
      </div>

      <div v-if="isLoading" class="loading-state">
        <el-icon class="is-loading"><Loading /></el-icon>
        <p>正在读取文件指纹并连接区块链节点...</p>
      </div>

      <div v-if="verifyResult" class="result-card" :class="verifyResult.valid ? 'success' : 'fail'">
        <div class="icon-area">
          <el-icon v-if="verifyResult.valid"><CircleCheck /></el-icon>
          <el-icon v-else><CircleClose /></el-icon>
        </div>
        <div class="text-area">
          <h3>{{ verifyResult.valid ? '验证通过：文件真实有效' : '验证失败：文件可能已被篡改' }}</h3>
          <p>{{ verifyResult.message }}</p>

          <div v-if="verifyResult.valid" class="meta-info">
            <div class="meta-row"><span>合同标题:</span> {{ verifyResult.contract_title }}</div>
            <div class="meta-row"><span>链上哈希:</span> <code class="hash">{{ verifyResult.tx_hash }}</code></div>
            <div class="meta-row"><span>存证时间:</span> {{ verifyResult.block_time }}</div>
          </div>
        </div>
      </div>

    </div>
  </div>
</template>

<style scoped>
.verify-page {
  min-height: 100vh;
  background: linear-gradient(135deg, #0f2027 0%, #203a43 50%, #2c5364 100%);
  color: white;
  display: flex; flex-direction: column;
}
.nav-bar { padding: 20px 40px; display: flex; justify-content: space-between; align-items: center; }
.brand { font-size: 24px; font-weight: bold; cursor: pointer; }
.brand span { color: #409EFF; }
.login-btn { background: transparent; color: white; border-color: rgba(255,255,255,0.3); }
.login-btn:hover { background: white; color: #333; }

.center-box { width: 100%; max-width: 700px; margin: 80px auto; text-align: center; }
.main-title { font-size: 42px; margin-bottom: 10px; letter-spacing: 2px; }
.sub-title { color: #aaa; margin-bottom: 50px; font-size: 16px; }

.upload-dragger :deep(.el-upload-dragger) {
  background: rgba(255,255,255,0.05);
  border: 2px dashed #555;
  border-radius: 12px;
  height: 200px;
  display: flex; flex-direction: column; justify-content: center; align-items: center;
  transition: all 0.3s;
}
.upload-dragger :deep(.el-upload-dragger:hover) {
  border-color: #409EFF;
  background: rgba(64,158,255,0.1);
}
.upload-dragger :deep(.el-upload__text) { color: #ccc; margin-top: 10px; }

.loading-state { margin-top: 30px; font-size: 18px; color: #409EFF; }
.loading-state .el-icon { font-size: 30px; margin-bottom: 10px; }

.result-card {
  margin-top: 40px; background: white; color: #333;
  padding: 30px; border-radius: 12px; text-align: left;
  display: flex; gap: 20px;
  box-shadow: 0 10px 30px rgba(0,0,0,0.3);
  animation: slideUp 0.5s ease-out;
}
@keyframes slideUp { from { transform: translateY(20px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }

.result-card.success { border-left: 6px solid #67C23A; }
.result-card.fail { border-left: 6px solid #F56C6C; }

.icon-area { font-size: 48px; display: flex; align-items: center; }
.success .icon-area { color: #67C23A; }
.fail .icon-area { color: #F56C6C; }

.text-area h3 { margin: 0 0 10px 0; font-size: 20px; }
.meta-info { background: #f5f7fa; padding: 15px; border-radius: 8px; margin-top: 15px; font-size: 13px; }
.meta-row { margin-bottom: 6px; }
.meta-row span { font-weight: bold; color: #606266; margin-right: 5px; }
.hash { font-family: monospace; color: #409EFF; word-break: break-all; }
</style>