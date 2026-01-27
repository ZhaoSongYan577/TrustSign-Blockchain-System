<script setup>
import { ref, reactive, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { ArrowLeft, Search, UserFilled, Close } from '@element-plus/icons-vue'

const router = useRouter()
const route = useRoute()

// 🔒 物理隔离：我的信息 vs 对方信息
const myInfo = ref({})
const targetPartner = ref(null)

const isLoading = ref(false)
const searchInput = ref('')
const isEditMode = ref(false)
const contractId = ref(null)

const form = reactive({
  title: '',
  content: '',
  partner_id: null
})

onMounted(async () => {
  // 1. 严格加载“我”的信息
  const cached = localStorage.getItem('user')
  if (cached) {
    myInfo.value = JSON.parse(cached)
  } else {
    router.push('/')
    return
  }

  // 2. 检查是“新建”还是“修改”
  if (route.query.id) {
    isEditMode.value = true
    contractId.value = route.query.id
    await loadContractData(route.query.id)
  }

  // 3. 检查是否有预设伙伴（从社交跳转）
  if (route.query.partner_id) {
    // 模拟搜索流程自动绑定
    autoBindPartner(route.query.partner_id)
  }
})

// 辅助：通过ID自动加载伙伴信息
const autoBindPartner = async (pid) => {
  // 这里简化处理，直接赋值ID，如果需要显示名字最好调一次API，但为了快先这样
  form.partner_id = parseInt(pid)
  targetPartner.value = { name: '已指定合作伙伴 (ID:' + pid + ')', id: pid }
}

// 加载旧数据
const loadContractData = async (id) => {
  try {
    const res = await fetch(`/api/contracts/${id}`)
    const data = await res.json()
    form.title = data.title
    form.content = data.content
    form.partner_id = data.partner_id

    if (data.partner_id) {
        targetPartner.value = { name: '已绑定签署方 (ID:'+data.partner_id+')', id: data.partner_id }
    }
  } catch (e) {
    ElMessage.error('加载失败')
  }
}

// 🔍 搜索逻辑：搜索成功直接绑定！
const performSearch = async () => {
  if (!searchInput.value) return
  try {
    const res = await fetch('/api/social/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: searchInput.value,
        user_id: myInfo.value.user_id
      })
    })
    const data = await res.json()
    if (res.ok) {
      // ✅ 修复点：搜到人直接绑定，不需要再点确认
      targetPartner.value = {
        id: data.id,
        name: data.company_name || data.username,
        pid: data.public_id
      }
      form.partner_id = data.id // 🔥 关键：自动填入表单
      ElMessage.success('已绑定合作方：' + targetPartner.value.name)
    } else {
      ElMessage.error(data.error || '未找到该用户')
      clearPartner()
    }
  } catch (e) {
    ElMessage.error('搜索错误')
  }
}

const clearPartner = () => {
  targetPartner.value = null
  form.partner_id = null
  searchInput.value = ''
}

const handleSave = async () => {
  if (!form.title) return ElMessage.warning('请输入合同标题')
  if (!form.content) return ElMessage.warning('请输入合同条款')

  // 如果用户在搜索框输了字但没点查找，提醒他
  if (!form.partner_id && searchInput.value) {
    return ElMessage.warning('您输入了商户号但未点击“查找”绑定，请先查找')
  }

  isLoading.value = true
  const endpoint = isEditMode.value ? '/api/contracts/update' : '/api/contracts/create'

  const payload = {
    user_id: myInfo.value.user_id,
    contract_id: contractId.value,
    title: form.title,
    content: form.content,
    partner_id: form.partner_id // 确保这里有值
  }

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(payload)
    })
    const data = await res.json()

    if (res.ok) {
      ElMessage.success('保存成功')
      const targetId = isEditMode.value ? contractId.value : data.contract_id
      router.push(`/contracts/detail/${targetId}`)
    } else {
      ElMessage.error(data.error || '保存失败')
    }
  } catch(e) {
    ElMessage.error('网络错误')
  } finally {
    isLoading.value = false
  }
}
</script>

<template>
  <div class="page">
    <div class="header">
      <el-button link :icon="ArrowLeft" @click="router.back()">返回</el-button>
      <h3>{{ isEditMode ? '修改合同' : '起草合同' }}</h3>
      <el-tag type="info">操作员: {{ myInfo.username }}</el-tag>
    </div>

    <div class="container">
      <el-form label-position="top">
        <el-form-item label="合同标题">
          <el-input v-model="form.title" size="large" placeholder="请输入合同名称" />
        </el-form-item>

        <el-form-item label="签署方 (乙方)">
          <div class="partner-box">
             <div v-if="!targetPartner" style="display:flex; gap:10px; width:100%">
               <el-input
                 v-model="searchInput"
                 placeholder="请输入对方商户号 (例如 TS-FBCBAF39)"
                 @keyup.enter="performSearch"
               />
               <el-button @click="performSearch" :icon="Search" type="primary" plain>查找并绑定</el-button>
             </div>

             <div v-else class="selected-partner">
               <div class="p-info">
                 <el-icon><UserFilled /></el-icon>
                 <span class="p-name">{{ targetPartner.name }}</span>
                 <el-tag size="small" type="success">已绑定</el-tag>
               </div>
               <el-button type="danger" link :icon="Close" @click="clearPartner">更换</el-button>
             </div>
          </div>
          <div class="tip-text">提示：不指定签署方则该合同仅自己可见（草稿）。</div>
        </el-form-item>

        <el-form-item label="正文条款">
          <div style="height: 400px; border:1px solid #ccc; background: white;">
             <QuillEditor v-model:content="form.content" contentType="html" theme="snow" />
          </div>
        </el-form-item>
      </el-form>

      <div class="actions">
         <el-button size="large" @click="router.back()">取消</el-button>
         <el-button type="primary" size="large" :loading="isLoading" @click="handleSave">保存并发送</el-button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.page { background: #f5f7fa; min-height: 100vh; padding: 20px; }
.header { background: white; padding: 15px 20px; border-radius: 8px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; }
.container { background: white; padding: 30px; border-radius: 8px; max-width: 900px; margin: 0 auto; }
.partner-box { background: #f0f9eb; padding: 15px; border-radius: 4px; border: 1px dashed #67C23A; }
.selected-partner { display: flex; align-items: center; justify-content: space-between; width: 100%; }
.p-info { display: flex; align-items: center; gap: 10px; font-weight: bold; color: #67C23A; }
.actions { margin-top: 30px; display: flex; justify-content: flex-end; gap: 15px; }
.tip-text { font-size: 12px; color: #909399; margin-top: 5px; }
</style>