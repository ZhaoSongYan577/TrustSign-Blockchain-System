
<script setup>
import { ref, onMounted, onUnmounted, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Search, Plus, DocumentAdd, UserFilled, Check, Close } from '@element-plus/icons-vue'

const router = useRouter()
const currentUser = ref({})
const activeFriend = ref(null)
const contacts = ref([])
const newRequests = ref([])
const messages = ref([])
const inputText = ref('')
const chatBodyRef = ref(null)

// 弹窗状态
const showAddModal = ref(false)
const searchId = ref('')
const searchResult = ref(null)
const greetingText = ref('你好，我想与贵司建立业务合作。')

let timer = null

onMounted(() => {
  const u = localStorage.getItem('user')
  if(u) currentUser.value = JSON.parse(u)
  loadData()
  timer = setInterval(refreshChat, 2000) // 2秒轮询一次，保证消息即时
})

onUnmounted(() => clearInterval(timer))

const loadData = async () => {
  try {
    const res = await fetch('/api/social/contacts', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({ user_id: currentUser.value.user_id })
    })
    const data = await res.json()
    contacts.value = data.contacts
    newRequests.value = data.new_requests
  } catch(e){}
}

const refreshChat = async () => {
  loadData() // 刷新列表状态
  if(activeFriend.value) {
    const res = await fetch('/api/social/chat/history', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        user_id: currentUser.value.user_id,
        friend_id: activeFriend.value.friend_id
      })
    })
    const newMsgs = await res.json()
    if(newMsgs.length > messages.value.length) {
      messages.value = newMsgs
      scrollToBottom()
    }
  }
}

const selectFriend = (friend) => {
  activeFriend.value = friend
  messages.value = []
  refreshChat()
}

const sendMessage = async () => {
  if(!inputText.value.trim()) return
  const txt = inputText.value
  inputText.value = ''

  await fetch('/api/social/chat/send', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({
      sender_id: currentUser.value.user_id,
      receiver_id: activeFriend.value.friend_id,
      content: txt
    })
  })
  refreshChat()
}

const scrollToBottom = () => {
  nextTick(() => {
    if(chatBodyRef.value) chatBodyRef.value.scrollTop = chatBodyRef.value.scrollHeight
  })
}

// 搜索商户
const handleSearch = async () => {
  if(!searchId.value) return
  const res = await fetch('/api/social/search', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({ query: searchId.value, user_id: currentUser.value.user_id })
  })
  const data = await res.json()
  if(res.ok) searchResult.value = data
  else { searchResult.value = null; ElMessage.error(data.error) }
}

const sendRequest = async () => {
  await fetch('/api/social/request/add', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({
      requester_id: currentUser.value.user_id,
      receiver_id: searchResult.value.id,
      greeting: greetingText.value
    })
  })
  ElMessage.success('申请已发送')
  showAddModal.value = false
}

const handleReq = async (id, action) => {
  await fetch('/api/social/request/handle', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({ request_id: id, action })
  })
  loadData()
}

// 核心跳转：带参数去起草合同
const goToCreateContract = () => {
  router.push(`/contracts/create?partner_id=${activeFriend.value.friend_id}`)
}
</script>

<template>
  <div class="layout">
    <div class="sidebar">
      <div class="header-btn">
        <el-button type="primary" style="width:100%" :icon="Plus" @click="showAddModal=true">添加新的合作伙伴</el-button>
      </div>

      <div v-if="newRequests.length > 0" class="req-box">
        <div class="sub-title">新的合作申请</div>
        <div v-for="req in newRequests" :key="req.request_id" class="req-item">
          <div class="info">
            <div class="name">{{ req.requester_name }}</div>
            <div class="greet">{{ req.greeting }}</div>
          </div>
          <div class="btns">
            <el-button size="small" circle type="success" :icon="Check" @click="handleReq(req.request_id, 'accept')" />
            <el-button size="small" circle type="danger" :icon="Close" @click="handleReq(req.request_id, 'reject')" />
          </div>
        </div>
      </div>

      <div class="list-box">
        <div
          v-for="c in contacts"
          :key="c.friend_id"
          class="contact-item"
          :class="{ active: activeFriend?.friend_id === c.friend_id }"
          @click="selectFriend(c)"
        >
          <el-avatar shape="square" :size="40" style="background:#409EFF">{{ c.name[0] }}</el-avatar>
          <div class="c-detail">
            <div class="c-row">
              <span class="c-name">{{ c.name }}</span>
              <span class="c-time">{{ c.last_time }}</span>
            </div>
            <div class="c-msg">{{ c.last_msg }}</div>
          </div>
        </div>
      </div>
    </div>

    <div class="main-area">
      <template v-if="activeFriend">
        <div class="top-bar">
          <span class="t-name">{{ activeFriend.name }}</span>
          <span class="t-id">ID: {{ activeFriend.public_id }}</span>
        </div>

        <div class="chat-content" ref="chatBodyRef">
          <div v-for="msg in messages" :key="msg.id" :class="['msg-row', msg.is_me ? 'me' : 'other']">
            <el-avatar :size="32">{{ msg.is_me ? '我' : activeFriend.name[0] }}</el-avatar>
            <div class="bubble">{{ msg.content }}</div>
          </div>
        </div>

        <div class="input-area">
          <div class="tools">
             <el-tooltip content="为此伙伴起草合同"><el-button type="primary" size="small" :icon="DocumentAdd" @click="goToCreateContract">起草合同</el-button></el-tooltip>
          </div>
          <textarea v-model="inputText" @keyup.enter="sendMessage" placeholder="按 Enter 发送消息..."></textarea>
          <el-button class="send-btn" size="small" @click="sendMessage">发送</el-button>
        </div>
      </template>
      <div v-else class="empty">
        请选择左侧合作伙伴进行沟通
      </div>
    </div>

    <el-dialog v-model="showAddModal" title="添加合作伙伴" width="400px">
      <el-input v-model="searchId" placeholder="输入商户ID (TS-xxxx)" :prefix-icon="Search">
        <template #append><el-button @click="handleSearch">查找</el-button></template>
      </el-input>
      <div v-if="searchResult" class="res-box">
        <div class="res-row">
           <el-avatar :icon="UserFilled" />
           <div style="margin-left:10px; font-weight:bold">{{ searchResult.company_name }}</div>
        </div>
        <template v-if="searchResult.relation_status === 'none'">
           <el-input v-model="greetingText" type="textarea" style="margin:10px 0" />
           <el-button type="primary" style="width:100%" @click="sendRequest">发送申请</el-button>
        </template>
        <div v-else class="status-tip">已经是合作伙伴或已申请</div>
      </div>
    </el-dialog>
  </div>
</template>

<style scoped>
.layout { display: flex; height: 100vh; background: #f5f7fa; }
.sidebar { width: 300px; background: white; border-right: 1px solid #ddd; display: flex; flex-direction: column; }
.header-btn { padding: 15px; border-bottom: 1px solid #eee; }
.req-box { background: #fdf6ec; padding: 10px; }
.sub-title { font-size: 12px; color: #e6a23c; margin-bottom: 5px; }
.req-item { display: flex; justify-content: space-between; align-items: center; margin-bottom: 5px; background: white; padding: 5px; border-radius: 4px; }
.req-info .name { font-size: 13px; font-weight: bold; }
.req-info .greet { font-size: 11px; color: #999; }
.list-box { flex: 1; overflow-y: auto; }
.contact-item { display: flex; padding: 15px; cursor: pointer; border-bottom: 1px solid #f5f5f5; }
.contact-item:hover, .contact-item.active { background: #ecf5ff; }
.c-detail { flex: 1; margin-left: 10px; overflow: hidden; }
.c-row { display: flex; justify-content: space-between; margin-bottom: 5px; }
.c-name { font-weight: bold; font-size: 14px; }
.c-time { font-size: 12px; color: #999; }
.c-msg { font-size: 12px; color: #666; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

.main-area { flex: 1; display: flex; flex-direction: column; background: #f0f2f5; }
.top-bar { height: 60px; background: white; border-bottom: 1px solid #ddd; display: flex; align-items: center; padding: 0 20px; justify-content: space-between; }
.t-name { font-size: 16px; font-weight: bold; }
.t-id { font-size: 12px; color: #999; }
.chat-content { flex: 1; padding: 20px; overflow-y: auto; }
.msg-row { display: flex; margin-bottom: 15px; gap: 10px; }
.msg-row.me { flex-direction: row-reverse; }
.bubble { background: white; padding: 10px; border-radius: 5px; max-width: 70%; font-size: 14px; box-shadow: 0 1px 2px rgba(0,0,0,0.1); }
.msg-row.me .bubble { background: #95ec69; }

.input-area { height: 160px; background: white; border-top: 1px solid #ddd; display: flex; flex-direction: column; position: relative; }
.tools { padding: 5px 10px; background: #fafafa; border-bottom: 1px solid #eee; }
textarea { flex: 1; border: none; padding: 10px; outline: none; resize: none; }
.send-btn { position: absolute; bottom: 15px; right: 20px; }
.empty { flex: 1; display: flex; align-items: center; justify-content: center; color: #999; }
.res-box { margin-top: 15px; padding: 10px; background: #f9f9f9; }
.res-row { display: flex; align-items: center; margin-bottom: 10px; }
.status-tip { text-align: center; color: #999; font-size: 12px; }
</style>