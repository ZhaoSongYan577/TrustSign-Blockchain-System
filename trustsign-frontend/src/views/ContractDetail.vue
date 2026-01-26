<script setup>
import { ref, onMounted, onUnmounted, computed, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { ArrowLeft, ChatDotRound, EditPen, Check, Promotion } from '@element-plus/icons-vue'

const route = useRoute()
const router = useRouter()
const user = ref({})
const contract = ref({})
const messages = ref([])
const newMessage = ref('')
const chatListRef = ref(null) // 用于滚动到底部
let pollingTimer = null

const statusMap = { 'draft': '草稿', 'pending': '待签署', 'signed': '已签署', 'on_chain': '已存证' }

onMounted(async () => {
  const userData = localStorage.getItem('user')
  if (userData) user.value = JSON.parse(userData)

  await loadContract()
  await loadMessages()

  // 启动轮询：每3秒去后端拉取一次最新消息
  pollingTimer = setInterval(loadMessages, 3000)
})

onUnmounted(() => {
  // 离开页面时清除轮询定时器
  if (pollingTimer) clearInterval(pollingTimer)
})

const loadContract = async () => {
  const res = await fetch(`/api/contracts/${route.params.id}`)
  contract.value = await res.json()
}

// 👇 核心修复：从后端加载真实消息
const loadMessages = async () => {
  try {
    const res = await fetch(`/api/contracts/${route.params.id}/messages`)
    if (res.ok) {
      const newMessages = await res.json()
      // 简单粗暴：如果消息数量变了，就更新并滚动到底部
      if (newMessages.length > messages.value.length) {
        messages.value = newMessages
        scrollToBottom()
      }
    }
  } catch (e) {
    console.error('加载消息失败', e)
  }
}

// 滚动到最新消息
const scrollToBottom = () => {
  nextTick(() => {
    if (chatListRef.value) {
      chatListRef.value.scrollTop = chatListRef.value.scrollHeight
    }
  })
}

// 👇 核心修复：发送真实消息到后端
const sendMessage = async () => {
  if (!newMessage.value.trim()) return

  const contentToSend = newMessage.value
  newMessage.value = '' // 先清空输入框提升体验

  try {
    const res = await fetch('/api/contracts/message', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contract_id: contract.value.id,
        user_id: user.value.user_id,
        content: contentToSend
      })
    })
    if (res.ok) {
      loadMessages() // 发送成功后立即拉取一次
    }
  } catch (e) {
    ElMessage.error('发送失败')
    newMessage.value = contentToSend // 失败了把内容放回去
  }
}

const isOwner = computed(() => contract.value.user_id === user.value.user_id)
const isPartner = computed(() => contract.value.partner_id === user.value.user_id)

// 发起签署
const handleLaunch = async () => {
  await updateStatus('pending')
  ElMessage.success('已发起签署，乙方将收到通知')
  loadContract()
}

// 立即签署
const handleSign = async () => {
  try {
    const res = await fetch('/api/contracts/sign', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contract_id: contract.value.id,
        user_id: user.value.user_id
      })
    })
    if (res.ok) {
      ElMessage.success('签署成功！')
      loadContract()
      // 发一条系统消息
      sendMessageSystem('我已完成签署。')
    }
  } catch (e) {
    ElMessage.error(e.message || '签署失败')
  }
}

// 发送系统提示消息的辅助函数
const sendMessageSystem = async (text) => {
   await fetch('/api/contracts/message', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contract_id: contract.value.id,
        user_id: user.value.user_id,
        content: `[系统消息] ${text}`
      })
    })
    loadMessages()
}

const updateStatus = async (status) => {
  await fetch('/api/contracts/status', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contract_id: contract.value.id, status })
  })
}
</script>

<template>
  <div class="room-container">
    <header class="room-header">
      <div class="left">
        <el-button link :icon="ArrowLeft" @click="router.back()">返回列表</el-button>
        <span class="title">{{ contract.title }}</span>
        <el-tag effect="dark" :type="contract.status === 'signed' ? 'success' : ''">{{ statusMap[contract.status] }}</el-tag>
      </div>
      <div class="rightActions">
        <template v-if="contract.status === 'draft' && isOwner">
           <el-button type="primary" :icon="Promotion" @click="handleLaunch">发起签署</el-button>
        </template>
        <template v-if="contract.status === 'pending' && isPartner">
           <el-button type="success" :icon="EditPen" @click="handleSign">立即签署</el-button>
        </template>
        <template v-if="contract.status === 'signed'">
           <el-button type="success" plain :icon="Check" disabled>签署完成</el-button>
        </template>
      </div>
    </header>

    <div class="room-body">
      <div class="contract-viewer">
        <div class="paper ql-editor" v-html="contract.content"></div>
      </div>

      <div class="chat-panel">
        <div class="chat-header">
          <el-icon><ChatDotRound /></el-icon> 协商记录
        </div>
        <div class="chat-list" ref="chatListRef">
          <div
            v-for="msg in messages"
            :key="msg.id"
            :class="['msg-row', msg.sender_id === user.user_id ? 'me' : 'other']"
          >
            <el-avatar class="avatar" :size="30" :style="{background: msg.sender_id === user.user_id ? '#409EFF' : '#fab6b6'}">
              {{ msg.sender_name[0].toUpperCase() }}
            </el-avatar>
            <div class="bubble-container">
              <div class="sender-name" v-if="msg.sender_id !== user.user_id">{{ msg.sender_name }}</div>
              <div class="bubble">
                <div class="content">{{ msg.content }}</div>
              </div>
              <div class="time">{{ msg.created_at.substring(5, 16) }}</div>
            </div>
          </div>
        </div>
        <div class="chat-input">
          <el-input
            v-model="newMessage"
            placeholder="输入协商内容..."
            @keyup.enter="sendMessage"
          >
            <template #append>
              <el-button @click="sendMessage">发送</el-button>
            </template>
          </el-input>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.room-container { height: 100vh; display: flex; flex-direction: column; background: #f0f2f5; }
.room-header { height: 60px; background: white; border-bottom: 1px solid #ddd; display: flex; align-items: center; justify-content: space-between; padding: 0 20px; box-shadow: 0 1px 4px rgba(0,0,0,0.05); z-index: 10; }
.left { display: flex; align-items: center; gap: 15px; }
.title { font-size: 16px; font-weight: bold; color: #333; }

.room-body { flex: 1; display: flex; overflow: hidden; }
.contract-viewer { flex: 1; overflow-y: auto; padding: 30px; display: flex; justify-content: center; background: #eef0f5; }
/* 引入 quill 的样式确保预览和编辑一致 */
.paper { width: 210mm; min-height: 297mm; background: white; box-shadow: 0 4px 15px rgba(0,0,0,0.08); padding: 40px !important; }

.chat-panel { width: 380px; background: white; border-left: 1px solid #ddd; display: flex; flex-direction: column; box-shadow: -2px 0 10px rgba(0,0,0,0.05); z-index: 5; }
.chat-header { height: 50px; border-bottom: 1px solid #eee; display: flex; align-items: center; padding: 0 20px; font-weight: bold; gap: 8px; color: #333; background: #fafafa; }
.chat-list { flex: 1; overflow-y: auto; padding: 20px; background: #f3f5f7; scroll-behavior: smooth; }
.chat-input { padding: 15px; border-top: 1px solid #eee; background: white; }

.msg-row { display: flex; margin-bottom: 20px; gap: 10px; }
.msg-row.me { flex-direction: row-reverse; }
.bubble-container { display: flex; flex-direction: column; max-width: 75%; }
.msg-row.me .bubble-container { align-items: flex-end; }
.sender-name { font-size: 12px; color: #999; margin-bottom: 4px; margin-left: 4px; }
.bubble { background: white; padding: 10px 14px; border-radius: 12px; font-size: 14px; box-shadow: 0 1px 2px rgba(0,0,0,0.05); position: relative; word-break: break-word;}
.msg-row.other .bubble { border-top-left-radius: 2px; }
.msg-row.me .bubble { background: #95ec69; border-top-right-radius: 2px; }
.time { font-size: 12px; color: #ccc; margin-top: 6px; margin-right: 4px; }
</style>