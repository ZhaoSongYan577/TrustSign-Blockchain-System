<template>
  <section class="verify-page">
    <!--
      页面头部：
      该页面面向第三方核验方。
      核验方只需要知道合同 ID，再提交文件内容或哈希值，
      页面就会调用后端的 /api/contracts/:contractId/integrity/verify 接口。
    -->
    <header class="hero">
      <div>
        <p class="eyebrow">TrustSign Verification Portal</p>
        <h1>第三方核验页面</h1>
        <p class="hero-text">
          支持文件上传校验、手动正文校验和哈希值快速比对，核心目标是验证合同是否被篡改。
        </p>
      </div>
    </header>

    <section class="verify-grid">
      <!--
        左侧是核验输入区：
        这里把三个核验入口全部放在同一页，便于第三方根据手头证据类型自由选择。
      -->
      <article class="panel">
        <div class="panel-head">
          <h2>核验输入</h2>
          <p>请输入合同 ID，并选择文件、正文或哈希中的任意一种发起校验。</p>
        </div>

        <label>
          <span>合同 ID</span>
          <input v-model.trim="contractId" type="text" placeholder="例如：1" />
        </label>

        <!--
          文件上传说明：
          浏览器无法把本机绝对路径直接安全传给后端使用，
          因此前端采用“读取文件文本内容 -> 作为 rawContent 提交”的方式接入后端校验接口。
          这与后端的 rawContent 校验分支完全兼容。
        -->
        <div class="upload-box">
          <span>上传待核验文件</span>
          <input type="file" accept=".txt,.md,.json,.pdf" @change="handleFileChange" />
          <p v-if="selectedFileName" class="file-name">当前文件：{{ selectedFileName }}</p>
          <button class="primary-btn" @click="submitByFileContent">上传文件并核验</button>
        </div>

        <!--
          手动正文输入：
          如果第三方拿到的是一份文本内容，而不是文件本身，
          可以直接把内容粘贴进来，页面会调用 rawContent 校验。
        -->
        <label>
          <span>手动输入合同正文</span>
          <textarea
            v-model="rawContent"
            rows="8"
            placeholder="粘贴待核验的合同正文，后端会重新计算 SHA-256 与存证值比对"
          />
        </label>
        <button class="secondary-btn" @click="submitByRawContent">使用正文校验</button>

        <!--
          哈希值输入：
          如果第三方系统已经自行算出了摘要值，
          可以直接把 hashValue 提交给后端做最终比对。
        -->
        <label>
          <span>哈希值比对</span>
          <input
            v-model.trim="hashValue"
            type="text"
            placeholder="粘贴 64 位 SHA-256 十六进制摘要"
          />
        </label>
        <button class="secondary-btn" @click="submitByHashValue">使用哈希校验</button>
      </article>

      <!--
        右侧是核验结果展示区：
        后端返回的 storedHash、calculatedHash、matched、message 都会在这里可视化展示。
      -->
      <article class="panel result-panel">
        <div class="panel-head">
          <h2>核验结果</h2>
          <p>结果字段直接映射后端 verifyContractIntegrity 的返回结构。</p>
        </div>

        <p v-if="feedback.message" :class="['feedback', feedback.type]">
          {{ feedback.message }}
        </p>

        <div v-if="result" class="result-card">
          <div class="result-head">
            <strong>{{ result.matched ? '校验通过' : '校验失败' }}</strong>
            <span class="badge" :data-state="result.matched ? 'passed' : 'failed'">
              {{ result.matched ? 'MATCHED' : 'MISMATCH' }}
            </span>
          </div>

          <dl class="result-list">
            <div>
              <dt>合同编号</dt>
              <dd>{{ result.contractNo }}</dd>
            </div>
            <div>
              <dt>合同状态</dt>
              <dd>{{ result.contractStatus }}</dd>
            </div>
            <div>
              <dt>核验来源</dt>
              <dd>{{ result.evidenceSource }}</dd>
            </div>
            <div>
              <dt>存证哈希</dt>
              <dd>{{ result.storedHash }}</dd>
            </div>
            <div>
              <dt>重新计算哈希</dt>
              <dd>{{ result.calculatedHash }}</dd>
            </div>
            <div>
              <dt>核验时间</dt>
              <dd>{{ formatTime(result.verifiedAt) }}</dd>
            </div>
            <div v-if="result.resolvedFilePath">
              <dt>服务端文件路径</dt>
              <dd>{{ result.resolvedFilePath }}</dd>
            </div>
            <div>
              <dt>结果说明</dt>
              <dd>{{ result.message }}</dd>
            </div>
          </dl>
        </div>

        <div v-else class="empty-state">
          尚未发起核验。请在左侧输入合同 ID，并选择一种核验方式。
        </div>
      </article>
    </section>
  </section>
</template>

<script setup>
/**
 * 第三方核验页面
 *
 * 与后端的核心对接点只有一个：
 * POST /api/contracts/:contractId/integrity/verify
 *
 * 但为了兼容第三方真实使用场景，前端拆成三种入口：
 * 1. 上传文件 -> 浏览器读取文本 -> 作为 rawContent 提交
 * 2. 直接粘贴正文 -> rawContent 提交
 * 3. 直接输入摘要 -> hashValue 提交
 */
import { reactive, ref } from 'vue';
import { verifyContractIntegrity } from '../../api/verification';

const contractId = ref('');
const selectedFileName = ref('');
const fileContent = ref('');
const rawContent = ref('');
const hashValue = ref('');
const result = ref(null);

const feedback = reactive({
  type: 'info',
  message: ''
});

function setFeedback(message, type = 'info') {
  feedback.message = message;
  feedback.type = type;
}

/**
 * 读取上传文件内容。
 *
 * 说明：
 * - 浏览器 File 对象可以安全读取文本内容
 * - 读取完成后，将内容暂存在 fileContent 中
 * - 点击“上传文件并核验”时，再把 fileContent 发给后端
 */
async function handleFileChange(event) {
  const file = event.target.files?.[0];

  if (!file) {
    selectedFileName.value = '';
    fileContent.value = '';
    return;
  }

  selectedFileName.value = file.name;
  fileContent.value = await file.text();
  setFeedback(`文件 ${file.name} 已读取完成，可直接发起核验。`, 'success');
}

async function submitVerification(payload, successMessage) {
  if (!contractId.value) {
    setFeedback('请先输入合同 ID。', 'error');
    return;
  }

  try {
    const response = await verifyContractIntegrity(contractId.value, payload);
    result.value = response.data;
    setFeedback(successMessage, response.data.matched ? 'success' : 'error');
  } catch (error) {
    setFeedback(error.message || '防篡改校验失败。', 'error');
  }
}

async function submitByFileContent() {
  if (!fileContent.value) {
    setFeedback('请先选择要核验的文件。', 'error');
    return;
  }

  await submitVerification(
    { rawContent: fileContent.value, actorUserId: 'third-party-verifier' },
    '文件内容已提交至后端完成防篡改校验。'
  );
}

async function submitByRawContent() {
  if (!rawContent.value.trim()) {
    setFeedback('请输入待核验的合同正文。', 'error');
    return;
  }

  await submitVerification(
    { rawContent: rawContent.value, actorUserId: 'third-party-verifier' },
    '正文内容已提交至后端完成防篡改校验。'
  );
}

async function submitByHashValue() {
  if (!hashValue.value.trim()) {
    setFeedback('请输入待比对的哈希值。', 'error');
    return;
  }

  await submitVerification(
    { hashValue: hashValue.value, actorUserId: 'third-party-verifier' },
    '哈希值已提交至后端完成比对。'
  );
}

function formatTime(value) {
  if (!value) {
    return '暂无';
  }

  return new Date(value).toLocaleString('zh-CN');
}
</script>

<style scoped>
.verify-page {
  min-height: 100vh;
  padding: 32px;
  color: #1f2937;
  background:
    radial-gradient(circle at top left, rgba(128, 199, 190, 0.24), transparent 22%),
    radial-gradient(circle at bottom right, rgba(245, 192, 112, 0.22), transparent 24%),
    linear-gradient(180deg, #f7fbfa 0%, #eff5f3 100%);
}

.hero,
.panel,
.result-card {
  border: 1px solid rgba(31, 41, 55, 0.08);
  box-shadow: 0 18px 44px rgba(31, 41, 55, 0.08);
}

.hero {
  margin-bottom: 24px;
  padding: 28px;
  border-radius: 28px;
  background: rgba(255, 255, 255, 0.9);
}

.eyebrow {
  margin: 0 0 8px;
  font-size: 12px;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: #0f766e;
}

.hero h1,
.panel-head h2 {
  margin: 0;
  font-family: Georgia, 'Times New Roman', serif;
}

.hero h1 {
  font-size: clamp(30px, 4vw, 48px);
}

.hero-text,
.panel-head p,
.file-name,
.empty-state,
.result-list dt {
  color: #5b6878;
}

.verify-grid {
  display: grid;
  grid-template-columns: 0.95fr 1.05fr;
  gap: 20px;
}

.panel {
  padding: 24px;
  border-radius: 28px;
  background: rgba(255, 255, 255, 0.9);
}

.panel-head {
  margin-bottom: 18px;
}

label,
.upload-box {
  display: grid;
  gap: 8px;
  margin-bottom: 16px;
}

input,
textarea,
button {
  font: inherit;
}

input,
textarea {
  width: 100%;
  padding: 12px 14px;
  border: 1px solid rgba(31, 41, 55, 0.14);
  border-radius: 16px;
  background: #fcfffe;
}

input:focus,
textarea:focus {
  outline: none;
  border-color: #14967f;
  box-shadow: 0 0 0 4px rgba(20, 150, 127, 0.12);
}

.primary-btn,
.secondary-btn {
  cursor: pointer;
  border: none;
  border-radius: 999px;
  padding: 12px 18px;
}

.primary-btn {
  color: white;
  background: linear-gradient(135deg, #0d786d, #12a594);
}

.secondary-btn {
  color: #114b48;
  background: #e5f7f4;
}

.feedback {
  margin: 0 0 16px;
  padding: 12px 14px;
  border-radius: 16px;
}

.feedback.success {
  color: #14532d;
  background: #ecfdf3;
}

.feedback.error {
  color: #991b1b;
  background: #fef2f2;
}

.result-card {
  padding: 18px;
  border-radius: 22px;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.98), rgba(245, 252, 250, 0.96));
}

.result-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
}

.result-head strong {
  font-size: 28px;
  font-family: Georgia, 'Times New Roman', serif;
}

.badge {
  padding: 6px 12px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
}

.badge[data-state='passed'] {
  color: #166534;
  background: #e9fce9;
}

.badge[data-state='failed'] {
  color: #991b1b;
  background: #fee2e2;
}

.result-list {
  display: grid;
  gap: 14px;
}

.result-list div {
  padding: 14px;
  border-radius: 18px;
  background: #f7fbfa;
}

.result-list dt {
  margin-bottom: 6px;
}

.result-list dd {
  margin: 0;
  word-break: break-all;
  color: #152231;
}

.empty-state {
  padding: 20px;
  border-radius: 18px;
  text-align: center;
  background: #f7faf9;
}

@media (max-width: 1080px) {
  .verify-grid {
    grid-template-columns: 1fr;
  }
}
</style>
