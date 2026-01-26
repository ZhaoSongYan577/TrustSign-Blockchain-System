<script setup>
import { ref, reactive, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { ArrowLeft, Search, Document, UploadFilled, CircleCheck, UserFilled } from '@element-plus/icons-vue'

const router = useRouter()
const route = useRoute()
const isLoading = ref(false)
const contractId = ref(null)
const currentUser = ref({})

const partnerQuery = ref('')
const searchResult = ref(null)
const isSearching = ref(false)

const form = reactive({
  title: '',
  content: '',
  partner_id: null,
  files: []
})

const toolbarOptions = [
  [{ 'header': [1, 2, 3, false] }],
  ['bold', 'italic', 'underline', 'strike'],
  [{ 'list': 'ordered'}, { 'list': 'bullet' }],
  [{ 'align': [] }, { 'color': [] }, { 'background': [] }],
  ['clean']
]

onMounted(() => {
  const userData = localStorage.getItem('user')
  if (userData) currentUser.value = JSON.parse(userData)
  if (route.query.id) {
    contractId.value = route.query.id
    loadContract(route.query.id)
  }
})

const handleSearchPartner = async () => {
  if (!partnerQuery.value) return
  isSearching.value = true
  searchResult.value = null
  try {
    const res = await fetch('/api/auth/search_user', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: partnerQuery.value })
    })
    const data = await res.json()
    if (res.ok) {
      if (data.id === currentUser.value.user_id) ElMessage.warning('不能和自己签署')
      else searchResult.value = data
    } else ElMessage.error(data.error)
  } catch (e) { ElMessage.error('搜索失败') }
  finally { isSearching.value = false }
}

const confirmPartner = () => {
  if (searchResult.value) {
    form.partner_id = searchResult.value.id
    ElMessage.success(`已指定签署方: ${searchResult.value.company_name}`)
  }
}

const loadContract = async (id) => {
  try {
    const res = await fetch(`/api/contracts/${id}`)
    const data = await res.json()
    form.title = data.title
    form.content = data.content
    form.partner_id = data.partner_id
    form.files = data.files || []
    if (form.partner_id) {
       // 简单回显，实际应调接口查名字
       searchResult.value = { id: form.partner_id, company_name: '已指定的合作伙伴' }
    }
  } catch (error) { ElMessage.error('加载失败') }
}

const handleSave = async () => {
  if (!form.title || !form.content) return ElMessage.warning('标题和正文不能为空')
  if (!form.partner_id) return ElMessage.warning('请先指定签署方')

  isLoading.value = true
  try {
    const res = await fetch('/api/contracts/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user_id: currentUser.value.user_id,
        title: form.title,
        content: form.content,
        partner_id: form.partner_id
      })
    })
    const data = await res.json()
    if (res.ok) {
      ElMessage.success('合同已保存')
      contractId.value = data.contract_id
      // 保存成功后跳转到详情页去发起
      setTimeout(() => {
         router.push(`/contracts/detail/${data.contract_id}`)
      }, 1000)
    } else throw new Error('保存失败')
  } catch (error) { ElMessage.error(error.message) }
  finally { isLoading.value = false }
}

const handleUploadSuccess = () => {
  ElMessage.success('附件上传成功')
  loadContract(contractId.value)
}
</script>

<template>
  <div class="editor-layout">
    <div class="nav-header">
      <el-button link :icon="ArrowLeft" @click="router.back()">返回工作台</el-button>
      <span class="page-title">{{ contractId ? '编辑合同' : '起草新合同' }}</span>
      <div style="width: 80px"></div> </div>

    <div class="content-body">
      <el-card shadow="never" class="info-card">
        <el-form label-position="top">
          <el-row :gutter="20">
            <el-col :span="12">
              <el-form-item label="合同标题">
                <el-input v-model="form.title" placeholder="例如：2026年度战略合作框架协议" size="large" />
              </el-form-item>
            </el-col>
            <el-col :span="12">
              <el-form-item label="指定签署方 (乙方)">
                <div v-if="!form.partner_id" class="partner-search">
                  <el-input
                    v-model="partnerQuery"
                    placeholder="请输入对方商户号 (例如: TS-xxxx)"
                    size="large"
                    @keyup.enter="handleSearchPartner"
                  >
                    <template #append>
                      <el-button :icon="Search" :loading="isSearching" @click="handleSearchPartner">查找</el-button>
                    </template>
                  </el-input>

                  <transition name="el-fade-in">
                    <div v-if="searchResult" class="search-result-pop">
                      <div class="company-info">
                        <el-avatar :icon="UserFilled" class="company-avatar" />
                        <div>
                          <div class="c-name">{{ searchResult.company_name }}</div>
                          <div class="c-id">ID: {{ searchResult.public_id }}</div>
                        </div>
                      </div>
                      <el-button type="primary" size="small" @click="confirmPartner">确认指定</el-button>
                    </div>
                  </transition>
                </div>

                <div v-else class="partner-selected">
                  <el-alert
                    type="success"
                    :closable="!contractId"
                    @close="form.partner_id = null; searchResult = null"
                  >
                    <template #title>
                      <div style="display: flex; align-items: center; font-weight: bold; font-size: 14px">
                        <el-icon class="el-icon--left"><CircleCheck /></el-icon>
                        已指定: {{ searchResult?.company_name || '合作伙伴' }}
                      </div>
                    </template>
                  </el-alert>
                </div>
              </el-form-item>
            </el-col>
          </el-row>
        </el-form>
      </el-card>

      <el-card shadow="never" class="editor-card" :body-style="{ padding: '0', height: '100%' }">
        <QuillEditor
          v-model:content="form.content"
          contentType="html"
          theme="snow"
          :toolbar="toolbarOptions"
          placeholder="请在此处输入合同正文条款..."
          class="custom-quill"
        />
      </el-card>

      <el-card shadow="never" class="bottom-card">
        <div class="attachments-area">
           <div class="section-title"><el-icon><Document /></el-icon> 合同附件</div>

           <div v-if="contractId" class="upload-box">
              <el-upload
                action="/api/contracts/upload_attachment"
                :data="{ contract_id: contractId }"
                :on-success="handleUploadSuccess"
                :show-file-list="false"
              >
                <el-button size="small" :icon="UploadFilled">上传附件</el-button>
              </el-upload>
              <div class="file-tags">
                <el-tag v-for="file in form.files" :key="file.id" type="info" class="file-tag">
                  {{ file.name }} ({{ (file.size/1024).toFixed(0) }}KB)
                </el-tag>
              </div>
           </div>
           <div v-else class="upload-tip">请先保存合同正文，再上传附件。</div>
        </div>

        <div class="action-buttons">
          <el-button size="large">取消</el-button>
          <el-button type="primary" size="large" :loading="isLoading" @click="handleSave">
            {{ contractId ? '保存修改' : '保存并去发起' }}
          </el-button>
        </div>
      </el-card>
    </div>
  </div>
</template>

<style scoped>
.editor-layout { height: 100vh; display: flex; flex-direction: column; background: #f5f7fa; }
.nav-header { height: 50px; background: white; border-bottom: 1px solid #eee; display: flex; align-items: center; justify-content: space-between; padding: 0 20px; flex-shrink: 0; }
.page-title { font-weight: 600; font-size: 16px; }

.content-body { flex: 1; overflow-y: auto; padding: 20px; display: flex; flex-direction: column; gap: 15px; max-width: 1200px; margin: 0 auto; width: 100%; }

.info-card { border-radius: 8px; }
.partner-search { position: relative; }
.search-result-pop { position: absolute; top: 45px; left: 0; right: 0; background: white; border: 1px solid #dcdfe6; box-shadow: 0 4px 12px rgba(0,0,0,0.1); border-radius: 4px; padding: 12px; display: flex; justify-content: space-between; align-items: center; z-index: 10; }
.company-info { display: flex; align-items: center; gap: 10px; }
.company-avatar { background: #409EFF; }
.c-name { font-weight: bold; }
.c-id { font-size: 12px; color: #999; }

.editor-card { flex: 1; min-height: 500px; display: flex; flex-direction: column; border-radius: 8px; overflow: hidden; }
:deep(.ql-toolbar) { border: none; border-bottom: 1px solid #eee; background: #fafafa; padding: 12px; }
:deep(.ql-container) { border: none; flex: 1; overflow-y: auto; font-size: 16px; font-family: 'Songti SC', serif; }
:deep(.ql-editor) { padding: 30px 40px; }

.bottom-card { border-radius: 8px; display: flex; justify-content: space-between; align-items: center; }
.attachments-area { flex: 1; }
.section-title { font-weight: bold; margin-bottom: 10px; display: flex; align-items: center; gap: 5px; }
.upload-box { display: flex; align-items: center; gap: 15px; }
.file-tags { display: flex; flex-wrap: wrap; gap: 8px; }
.upload-tip { color: #999; font-size: 13px; }
.action-buttons { display: flex; gap: 15px; }
</style>