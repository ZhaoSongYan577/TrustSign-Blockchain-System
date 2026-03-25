<template>
  <section class="dashboard-page">
    <header class="hero">
      <div>
        <p class="eyebrow">TrustSign User Workspace</p>
        <h1>普通用户工作台</h1>
        <p class="hero-text">
          当前账号：{{ currentUser?.username || '未登录' }}，专属 ID：{{ currentUser?.publicUserId || '生成中' }}。
          在这里可以按专属 ID 精准发起合同、实时查看自己相关的合同、执行手写电子签名或拒签，并查看完整审计轨迹。
        </p>
      </div>
      <div class="hero-actions">
        <button class="ghost-btn" :disabled="loading" @click="initializePage">
          {{ loading ? '刷新中...' : '刷新我的工作台' }}
        </button>
        <button class="ghost-btn" :disabled="!currentUser?.publicUserId" @click="handleCopyMyPublicUserId">
          复制我的专属 ID
        </button>
      </div>
    </header>

    <section class="security-grid">
      <article class="panel key-panel">
        <div class="panel-head">
          <h2>身份与密钥管理</h2>
          <p>商业级合同系统的前提是“谁发给谁”必须可识别，因此当前登录账号会同步展示专属 ID 与密钥状态。</p>
        </div>

        <div class="key-status-grid">
          <div class="key-status-item">
            <span>当前账号</span>
            <strong>{{ currentUser?.username || '暂无' }}</strong>
          </div>
          <div class="key-status-item">
            <span>专属 ID</span>
            <strong>{{ currentUser?.publicUserId || '生成中' }}</strong>
          </div>
          <div class="key-status-item">
            <span>密钥状态</span>
            <strong>{{ currentUser?.hasKeyPair ? '已托管' : '未生成' }}</strong>
          </div>
          <div class="key-status-item fingerprint full-width">
            <span>公钥指纹</span>
            <strong>{{ displayedKeyFingerprint }}</strong>
            <p class="fingerprint-hint">
              {{ currentUser?.publicKey ? '默认掩码显示，可切换完整指纹，并支持复制完整公钥 PEM。' : '尚未生成 RSA 密钥对' }}
            </p>
            <div class="fingerprint-actions">
              <button
                class="icon-btn"
                type="button"
                :disabled="!currentUser?.keyFingerprint"
                :aria-label="showFullFingerprint ? '隐藏完整公钥指纹' : '显示完整公钥指纹'"
                @click="toggleFingerprintVisibility"
              >
                <span class="icon-eye" :data-open="showFullFingerprint" aria-hidden="true"></span>
              </button>
              <button
                class="ghost-btn compact-btn"
                type="button"
                :disabled="!currentUser?.publicKey"
                @click="handleCopyPublicKey"
              >
                复制完整公钥
              </button>
            </div>
          </div>
        </div>

        <div class="key-actions">
          <button class="primary-btn" :disabled="generatingKeys" @click="handleGenerateMyKeyPair">
            {{ generatingKeys ? '生成并上传中...' : '生成我的 RSA 密钥对' }}
          </button>
          <button class="ghost-btn" @click="loadProfile">同步身份状态</button>
        </div>
      </article>
    </section>

    <section class="overview-grid">
      <article class="overview-card warm">
        <span>与我相关合同总数</span>
        <strong>{{ contracts.length }}</strong>
      </article>
      <article class="overview-card gold">
        <span>草稿中</span>
        <strong>{{ draftCount }}</strong>
      </article>
      <article class="overview-card blue">
        <span>待签署</span>
        <strong>{{ pendingCount }}</strong>
      </article>
      <article class="overview-card green">
        <span>已上链</span>
        <strong>{{ onChainCount }}</strong>
      </article>
      <article class="overview-card rose">
        <span>已拒签</span>
        <strong>{{ rejectedCount }}</strong>
      </article>
    </section>

    <section class="content-grid">
      <article class="panel form-panel">
        <div class="panel-head">
          <h2>精准定向发起合同</h2>
          <p>现在必须明确输入对方的专属 ID，系统才会把合同定向分发给对应签署人。</p>
        </div>

        <form class="form-grid" @submit.prevent="handleCreateContract">
          <label>
            <span>合同标题</span>
            <input v-model.trim="createForm.title" type="text" placeholder="例如：设备采购合同" />
          </label>

          <label>
            <span>发起人专属 ID</span>
            <input :value="currentUser?.publicUserId || ''" type="text" readonly />
          </label>

          <label>
            <span>发起人账号</span>
            <input :value="currentUser?.username || ''" type="text" readonly />
          </label>

          <label>
            <span>合同描述</span>
            <input
              v-model.trim="createForm.description"
              type="text"
              placeholder="例如：2026届毕业设计设备采购场景"
            />
          </label>

          <label class="full-span">
            <span>签署方专属 ID 列表</span>
            <textarea
              v-model="createForm.signatoriesText"
              rows="4"
              placeholder="每行一个专属 ID，支持：TSU-000002 或 TSU-000002,乙方张三"
            />
          </label>

          <label class="full-span">
            <span>合同正文</span>
            <textarea
              v-model="createForm.content"
              rows="9"
              placeholder="请输入需要提交给后端加密与存证的合同正文"
            />
          </label>

          <button class="primary-btn full-span" :disabled="submittingCreate">
            {{ submittingCreate ? '创建中...' : '创建并定向发送合同草稿' }}
          </button>
        </form>
      </article>

      <article class="panel list-panel">
        <div class="panel-head">
          <h2>我的合同列表</h2>
          <p>后端已按专属 ID 严格隔离。你只能看到自己发起的，或别人定向发给你的合同。系统每 5 秒自动刷新一次。</p>
        </div>

        <p v-if="feedback.message" :class="['feedback', feedback.type]">
          {{ feedback.message }}
        </p>

        <div v-if="contracts.length" class="contract-list">
          <article v-for="contract in contracts" :key="contract.id" class="contract-card">
            <div class="card-head">
              <div>
                <h3>{{ contract.title }}</h3>
                <p>
                  {{ contract.contractNo }} · 发起人 {{ contract.creatorUsername || '未知账号' }}
                  · {{ contract.creatorUserId }}
                </p>
              </div>
              <span class="status-pill" :data-status="contract.status">{{ contract.status }}</span>
            </div>

            <div class="card-meta">
              <span>哈希：{{ shortHash(contract.latestHash) }}</span>
              <span>签署进度：{{ signedCount(contract) }}/{{ contract.signatories?.length || 0 }}</span>
              <span>更新时间：{{ formatTime(contract.updatedAt) }}</span>
            </div>

            <div class="recipient-box">
              <span class="recipient-label">定向签署方</span>
              <div class="recipient-list">
                <span v-for="signatory in contract.signatories || []" :key="`${contract.id}-${signatory.userId}`" class="recipient-chip">
                  {{ signatory.displayName || signatory.username || signatory.userId }}
                  <em>{{ signatory.userId }}</em>
                </span>
              </div>
            </div>

            <div v-if="contract.status === 'DRAFT'" class="action-box">
              <button class="primary-btn" @click="handleSubmitForSign(contract)">
                提交签署
              </button>
            </div>

            <div v-if="contract.status === 'PENDING'" class="action-box">
              <p class="sign-tip">
                如果当前专属 ID 在定向签署方列表中，你可以选择手写签名后完成 RSA 签署，或直接拒签/退回并填写原因。
              </p>
              <div class="split-actions">
                <button
                  class="primary-btn"
                  :disabled="!currentUser?.hasKeyPair || !canCurrentUserSign(contract)"
                  @click="openSignatureDialog(contract)"
                >
                  {{ canCurrentUserSign(contract)
                    ? (currentUser?.hasKeyPair ? '打开手写签名并签署' : '请先生成并托管 RSA 密钥对')
                    : '该合同未定向发送给当前账号' }}
                </button>
                <button
                  class="danger-btn"
                  :disabled="!canCurrentUserSign(contract)"
                  @click="openRejectDialog(contract)"
                >
                  拒签 / 退回
                </button>
              </div>
            </div>

            <div v-if="contract.status === 'SIGNED'" class="action-box">
              <p class="sign-tip">
                点击后将把该合同的 SHA-256 摘要真实写入本地 Ganache 区块链。
              </p>
              <button class="primary-btn" @click="handleAnchorOnChain(contract)">
                发起真实链上存证
              </button>
            </div>

            <div v-if="contract.status === 'ONCHAIN'" class="chain-box">
              <p>链上平台：{{ contract.onChainRecord?.anchorPlatform || 'Ganache' }}</p>
              <p>交易哈希：{{ contract.onChainRecord?.txHash || '待补充' }}</p>
              <p>区块高度：{{ contract.onChainRecord?.blockNumber ?? '待补充' }}</p>
              <button class="download-btn" @click="handleDownloadCertificate(contract)">
                下载防伪证书 PDF
              </button>
            </div>

            <div v-if="contract.status === 'REJECTED'" class="rejected-box">
              <strong>该合同已被定向签署方拒签/退回</strong>
              <p>{{ resolveLatestRejectReason(contract) }}</p>
            </div>

            <div class="timeline-box">
              <div class="timeline-head">
                <div>
                  <strong>审计轨迹时间轴</strong>
                  <p>商业级签约平台的关键能力之一，是把每一次动作都变成可追溯证据。</p>
                </div>
                <button class="ghost-btn compact-btn" @click="toggleTimeline(contract.id)">
                  {{ expandedTimelineContractId === contract.id ? '收起时间轴' : '查看时间轴' }}
                </button>
              </div>

              <div v-if="expandedTimelineContractId === contract.id" class="timeline-list">
                <article
                  v-for="entry in getTimelineEntries(contract)"
                  :key="`${contract.id}-${entry.createdAt}-${entry.action}`"
                  class="timeline-item"
                >
                  <span class="timeline-dot" :data-action="entry.action"></span>
                  <div class="timeline-content">
                    <div class="timeline-meta">
                      <strong>{{ resolveAuditLabel(entry) }}</strong>
                      <span>{{ formatTime(entry.createdAt) }}</span>
                    </div>
                    <p>{{ resolveAuditDescription(entry) }}</p>
                    <small>操作人：{{ entry.actorUserId || 'system' }}</small>
                  </div>
                </article>
              </div>
            </div>
          </article>
        </div>

        <div v-else class="empty-state">
          暂无与你专属 ID 相关的合同数据，请先创建一份合同草稿或等待对方向你定向发送合同。
        </div>
      </article>
    </section>

    <div v-if="signatureDialogOpen" class="modal-mask">
      <div class="dialog-card signature-dialog">
        <div class="dialog-head">
          <div>
            <h2>手写电子签名</h2>
            <p>当前合同：{{ activeSigningContract?.contractNo || '暂无' }}。请先完成手写签名，再提交 RSA 数字签名。</p>
          </div>
          <button class="icon-btn" type="button" aria-label="关闭签名弹窗" @click="closeSignatureDialog">×</button>
        </div>

        <div class="signature-board">
          <canvas
            ref="signatureCanvasRef"
            class="signature-canvas"
            @pointerdown="handleCanvasPointerDown"
            @pointermove="handleCanvasPointerMove"
            @pointerup="handleCanvasPointerUp"
            @pointerleave="handleCanvasPointerUp"
            @pointercancel="handleCanvasPointerUp"
          ></canvas>
        </div>

        <div class="signature-preview" :class="{ empty: !signaturePreviewDataUrl }">
          <template v-if="signaturePreviewDataUrl">
            <span>签名预览</span>
            <img :src="signaturePreviewDataUrl" alt="手写电子签名预览" />
          </template>
          <template v-else>
            请在上方画板中完成手写签名。
          </template>
        </div>

        <div class="dialog-actions">
          <button class="ghost-btn" type="button" @click="clearSignatureCanvas">清空画板</button>
          <button class="ghost-btn" type="button" @click="closeSignatureDialog">取消</button>
          <button class="primary-btn" type="button" :disabled="signingContract" @click="submitHandwrittenSignature">
            {{ signingContract ? '签署中...' : '提交手写签名并完成签署' }}
          </button>
        </div>
      </div>
    </div>

    <div v-if="rejectDialogOpen" class="modal-mask">
      <div class="dialog-card reject-dialog">
        <div class="dialog-head">
          <div>
            <h2>拒签 / 退回合同</h2>
            <p>当前合同：{{ activeRejectContract?.contractNo || '暂无' }}。请输入拒签原因，系统会把该原因写入审计轨迹。</p>
          </div>
          <button class="icon-btn" type="button" aria-label="关闭拒签弹窗" @click="closeRejectDialog">×</button>
        </div>

        <label class="reject-label">
          <span>拒签原因</span>
          <textarea v-model.trim="rejectForm.reason" rows="5" placeholder="例如：合同金额有误，需甲方重新修改后再发起。" />
        </label>

        <div class="dialog-actions">
          <button class="ghost-btn" type="button" @click="closeRejectDialog">取消</button>
          <button class="danger-btn" type="button" :disabled="rejectingContract" @click="submitRejectContract">
            {{ rejectingContract ? '提交中...' : '确认拒签并退回' }}
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';

import {
  anchorContractOnChain,
  createContractDraft,
  downloadContractCertificate,
  getContractList,
  rejectContract,
  signContract,
  submitContractForSign
} from '../../api/contract';
import { getMyProfile, saveMyKeyPair } from '../../api/auth';
import { clearAuthSession, getAuthUser, updateAuthUser } from '../../utils/auth';

const router = useRouter();

const contracts = ref([]);
const currentUser = ref(getAuthUser());
const loading = ref(false);
const submittingCreate = ref(false);
const generatingKeys = ref(false);
const signingContract = ref(false);
const rejectingContract = ref(false);
const showFullFingerprint = ref(false);
const signatureDialogOpen = ref(false);
const rejectDialogOpen = ref(false);
const activeSigningContract = ref(null);
const activeRejectContract = ref(null);
const signatureCanvasRef = ref(null);
const signaturePreviewDataUrl = ref('');
const expandedTimelineContractId = ref(null);

let contractPollingTimer = null;
let isSignatureDrawing = false;
let signatureCanvasContext = null;
let hasSignatureStroke = false;
let lastPointerPoint = null;

const feedback = reactive({
  type: 'info',
  message: ''
});

const createForm = reactive({
  title: '',
  description: '',
  signatoriesText: '',
  content: ''
});

const rejectForm = reactive({
  reason: ''
});

const draftCount = computed(() => contracts.value.filter((item) => item.status === 'DRAFT').length);
const pendingCount = computed(() => contracts.value.filter((item) => item.status === 'PENDING').length);
const onChainCount = computed(() => contracts.value.filter((item) => item.status === 'ONCHAIN').length);
const rejectedCount = computed(() => contracts.value.filter((item) => item.status === 'REJECTED').length);
const displayedKeyFingerprint = computed(() => {
  const fingerprint = currentUser.value?.keyFingerprint || '';

  if (!fingerprint) {
    return '尚未生成 RSA 密钥对';
  }

  if (showFullFingerprint.value || fingerprint.length <= 8) {
    return fingerprint;
  }

  return `${fingerprint.slice(0, 4)}****${fingerprint.slice(-4)}`;
});

function setFeedback(message, type = 'info') {
  feedback.message = message;
  feedback.type = type;
}

function parseSignatoriesText(input) {
  return input
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [userId, displayName] = line.split(',').map((item) => item?.trim());
      return {
        userId,
        displayName: displayName || null
      };
    });
}

function normalizeCurrentPublicUserId() {
  return String(currentUser.value?.publicUserId || '').trim().toUpperCase();
}

function canCurrentUserSign(contract) {
  const currentPublicUserId = normalizeCurrentPublicUserId();
  const currentUsername = String(currentUser.value?.username || '').trim();

  return (contract.signatories || []).some((item) => {
    return item.userId === currentPublicUserId || item.username === currentUsername;
  });
}

async function loadProfile() {
  try {
    const response = await getMyProfile();
    currentUser.value = response.data;
    updateAuthUser(response.data);
  } catch (error) {
    clearAuthSession();
    router.push('/login');
    throw error;
  }
}

async function loadContracts(options = {}) {
  const { silent = false } = options;

  try {
    const response = await getContractList();
    contracts.value = response.data || [];
  } catch (error) {
    if (error.message?.includes('登录状态无效') || error.message?.includes('Bearer 令牌')) {
      clearAuthSession();
      router.push('/login');
      return;
    }

    if (!silent) {
      throw error;
    }
  }
}

async function initializePage() {
  loading.value = true;

  try {
    await loadProfile();
    await loadContracts();
  } catch (error) {
    setFeedback(error.message || '工作台数据加载失败。', 'error');
  } finally {
    loading.value = false;
  }
}

function startContractPolling() {
  stopContractPolling();

  contractPollingTimer = window.setInterval(() => {
    if (signatureDialogOpen.value || rejectDialogOpen.value || signingContract.value || rejectingContract.value) {
      return;
    }

    loadContracts({ silent: true });
  }, 5000);
}

function stopContractPolling() {
  if (contractPollingTimer) {
    window.clearInterval(contractPollingTimer);
    contractPollingTimer = null;
  }
}

async function handleCreateContract() {
  submittingCreate.value = true;

  try {
    const response = await createContractDraft({
      title: createForm.title,
      description: createForm.description,
      content: createForm.content,
      signatories: parseSignatoriesText(createForm.signatoriesText)
    });

    setFeedback(`合同创建成功：${response.data.contractNo}，已按专属 ID 完成定向分发。`, 'success');

    createForm.title = '';
    createForm.description = '';
    createForm.signatoriesText = '';
    createForm.content = '';

    await loadContracts();
  } catch (error) {
    setFeedback(error.message || '创建合同失败。', 'error');
  } finally {
    submittingCreate.value = false;
  }
}

async function handleSubmitForSign(contract) {
  try {
    await submitContractForSign(contract.id, {});
    setFeedback(`合同 ${contract.contractNo} 已进入待签署状态。`, 'success');
    await loadContracts();
  } catch (error) {
    setFeedback(error.message || '提交签署失败。', 'error');
  }
}

async function handleSignContract(contract, handwrittenSignatureImage) {
  try {
    await signContract(contract.id, {
      handwrittenSignatureImage
    });
    setFeedback(`合同 ${contract.contractNo} 已成功提交手写电子签名并完成 RSA 签署。`, 'success');
    await loadContracts();
  } catch (error) {
    setFeedback(error.message || '合同签名失败。', 'error');
    throw error;
  }
}

async function handleRejectContract(contract, reason) {
  try {
    await rejectContract(contract.id, {
      reason
    });
    setFeedback(`合同 ${contract.contractNo} 已按签署人意见拒签/退回。`, 'success');
    await loadContracts();
  } catch (error) {
    setFeedback(error.message || '合同拒签失败。', 'error');
    throw error;
  }
}

async function handleAnchorOnChain(contract) {
  try {
    await anchorContractOnChain(contract.id, {});
    setFeedback(`合同 ${contract.contractNo} 已真实写入 Ganache 链上。`, 'success');
    await loadContracts();
  } catch (error) {
    setFeedback(error.message || '真实链上存证失败。', 'error');
  }
}

async function handleDownloadCertificate(contract) {
  try {
    const { blob, fileName } = await downloadContractCertificate(contract.id);
    const fileUrl = window.URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = fileUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(fileUrl);

    setFeedback(`合同 ${contract.contractNo} 的防伪证书已开始下载。`, 'success');
  } catch (error) {
    setFeedback(error.message || 'PDF 防伪证书下载失败。', 'error');
  }
}

function toggleFingerprintVisibility() {
  if (!currentUser.value?.keyFingerprint) {
    return;
  }

  showFullFingerprint.value = !showFullFingerprint.value;
}

async function handleCopyText(text, successMessage) {
  if (!text) {
    return;
  }

  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.setAttribute('readonly', 'readonly');
      textarea.style.position = 'absolute';
      textarea.style.left = '-9999px';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }

    setFeedback(successMessage, 'success');
  } catch (error) {
    setFeedback('复制失败，请检查浏览器剪贴板权限。', 'error');
  }
}

function handleCopyMyPublicUserId() {
  return handleCopyText(currentUser.value?.publicUserId, '我的专属 ID 已复制到剪贴板。');
}

function handleCopyPublicKey() {
  return handleCopyText(currentUser.value?.publicKey, '完整公钥已复制到剪贴板。');
}

function arrayBufferToBase64(arrayBuffer) {
  const bytes = new Uint8Array(arrayBuffer);
  const chunkSize = 0x8000;
  let binary = '';

  for (let index = 0; index < bytes.length; index += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize));
  }

  return window.btoa(binary);
}

function toPem(arrayBuffer, label) {
  const base64 = arrayBufferToBase64(arrayBuffer);
  const lines = base64.match(/.{1,64}/g)?.join('\n') || base64;
  return `-----BEGIN ${label}-----\n${lines}\n-----END ${label}-----`;
}

async function handleGenerateMyKeyPair() {
  if (!window.crypto?.subtle) {
    setFeedback('当前浏览器不支持 Web Crypto API，无法生成 RSA 密钥对。', 'error');
    return;
  }

  generatingKeys.value = true;

  try {
    const keyPair = await window.crypto.subtle.generateKey(
      {
        name: 'RSASSA-PKCS1-v1_5',
        modulusLength: 2048,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: 'SHA-256'
      },
      true,
      ['sign', 'verify']
    );

    const publicKeyBuffer = await window.crypto.subtle.exportKey('spki', keyPair.publicKey);
    const privateKeyBuffer = await window.crypto.subtle.exportKey('pkcs8', keyPair.privateKey);

    const response = await saveMyKeyPair({
      publicKey: toPem(publicKeyBuffer, 'PUBLIC KEY'),
      privateKey: toPem(privateKeyBuffer, 'PRIVATE KEY')
    });

    currentUser.value = response.data;
    updateAuthUser(response.data);
    setFeedback('RSA 密钥对已生成并安全托管到后端。', 'success');
  } catch (error) {
    setFeedback(error.message || 'RSA 密钥对生成失败。', 'error');
  } finally {
    generatingKeys.value = false;
  }
}
function getCanvasPoint(event) {
  const canvas = signatureCanvasRef.value;

  if (!canvas) {
    return null;
  }

  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;

  return {
    x: (event.clientX - rect.left) * scaleX,
    y: (event.clientY - rect.top) * scaleY
  };
}

function refreshSignaturePreview() {
  signaturePreviewDataUrl.value = hasSignatureStroke
    ? signatureCanvasRef.value?.toDataURL('image/png') || ''
    : '';
}

function setupSignatureCanvas() {
  const canvas = signatureCanvasRef.value;

  if (!canvas) {
    return;
  }

  const devicePixelRatio = window.devicePixelRatio || 1;
  const width = canvas.clientWidth || 640;
  const height = canvas.clientHeight || 220;

  canvas.width = width * devicePixelRatio;
  canvas.height = height * devicePixelRatio;

  signatureCanvasContext = canvas.getContext('2d');

  if (!signatureCanvasContext) {
    setFeedback('当前浏览器无法初始化手写签名画板。', 'error');
    return;
  }

  signatureCanvasContext.scale(devicePixelRatio, devicePixelRatio);
  signatureCanvasContext.lineWidth = 2.6;
  signatureCanvasContext.lineCap = 'round';
  signatureCanvasContext.lineJoin = 'round';
  signatureCanvasContext.strokeStyle = '#123a7a';
  signatureCanvasContext.fillStyle = '#ffffff';
  signatureCanvasContext.fillRect(0, 0, width, height);

  hasSignatureStroke = false;
  lastPointerPoint = null;
  signaturePreviewDataUrl.value = '';
}

function clearSignatureCanvas() {
  setupSignatureCanvas();
}

function openSignatureDialog(contract) {
  activeSigningContract.value = contract;
  signatureDialogOpen.value = true;
  signaturePreviewDataUrl.value = '';

  nextTick(() => {
    setupSignatureCanvas();
  });
}

function closeSignatureDialog() {
  signatureDialogOpen.value = false;
  activeSigningContract.value = null;
  signaturePreviewDataUrl.value = '';
  isSignatureDrawing = false;
  hasSignatureStroke = false;
  lastPointerPoint = null;
}

function handleCanvasPointerDown(event) {
  if (!signatureCanvasContext) {
    return;
  }

  const point = getCanvasPoint(event);

  if (!point) {
    return;
  }

  hasSignatureStroke = true;
  isSignatureDrawing = true;
  lastPointerPoint = point;
  signatureCanvasContext.beginPath();
  signatureCanvasContext.moveTo(point.x, point.y);
  event.target.setPointerCapture?.(event.pointerId);
}

function handleCanvasPointerMove(event) {
  if (!isSignatureDrawing || !signatureCanvasContext) {
    return;
  }

  const point = getCanvasPoint(event);

  if (!point) {
    return;
  }

  lastPointerPoint = point;
  signatureCanvasContext.lineTo(point.x, point.y);
  signatureCanvasContext.stroke();
  refreshSignaturePreview();
}

function handleCanvasPointerUp() {
  if (!isSignatureDrawing || !signatureCanvasContext) {
    return;
  }

  if (lastPointerPoint) {
    signatureCanvasContext.lineTo(lastPointerPoint.x + 0.01, lastPointerPoint.y + 0.01);
    signatureCanvasContext.stroke();
  }

  isSignatureDrawing = false;
  signatureCanvasContext.closePath();
  refreshSignaturePreview();
}

async function submitHandwrittenSignature() {
  if (!activeSigningContract.value) {
    return;
  }

  if (!hasSignatureStroke || !signaturePreviewDataUrl.value) {
    setFeedback('请先在画板上完成手写签名。', 'error');
    return;
  }

  signingContract.value = true;

  try {
    await handleSignContract(activeSigningContract.value, signaturePreviewDataUrl.value);
    closeSignatureDialog();
  } catch (error) {
    /**
     * 错误提示已在 handleSignContract 中处理。
     */
  } finally {
    signingContract.value = false;
  }
}

function openRejectDialog(contract) {
  activeRejectContract.value = contract;
  rejectDialogOpen.value = true;
  rejectForm.reason = '';
}

function closeRejectDialog() {
  activeRejectContract.value = null;
  rejectDialogOpen.value = false;
  rejectForm.reason = '';
}

async function submitRejectContract() {
  if (!activeRejectContract.value) {
    return;
  }

  if (!rejectForm.reason) {
    setFeedback('请先填写拒签/退回原因。', 'error');
    return;
  }

  rejectingContract.value = true;

  try {
    await handleRejectContract(activeRejectContract.value, rejectForm.reason);
    closeRejectDialog();
  } catch (error) {
    /**
     * 错误提示已在 handleRejectContract 中处理。
     */
  } finally {
    rejectingContract.value = false;
  }
}

function toggleTimeline(contractId) {
  expandedTimelineContractId.value = expandedTimelineContractId.value === contractId ? null : contractId;
}

function getTimelineEntries(contract) {
  return [...(contract.auditTrail || [])]
    .sort((left, right) => new Date(right.createdAt) - new Date(left.createdAt))
    .slice(0, 8);
}

function resolveAuditLabel(entry) {
  const labelMap = {
    CONTRACT_CREATED: '合同创建',
    CONTRACT_STATUS_CHANGED: '状态流转',
    CONTRACT_SIGNED: '签署完成',
    CONTRACT_REJECTED_BY_SIGNER: '签署方拒签',
    CONTRACT_ANCHORED_ONCHAIN: '链上存证',
    CONTRACT_INTEGRITY_VERIFIED: '防篡改核验'
  };

  return labelMap[entry.action] || entry.action;
}

function resolveAuditDescription(entry) {
  const detail = entry.detail || {};

  if (entry.action === 'CONTRACT_CREATED') {
    return `发起人创建合同并定向发送给 ${detail.signatoryCount || 0} 位签署方。`;
  }

  if (entry.action === 'CONTRACT_STATUS_CHANGED') {
    return `状态从 ${detail.fromStatus || '未知'} 变更为 ${detail.toStatus || '未知'}。${detail.reason ? `原因：${detail.reason}` : ''}`;
  }

  if (entry.action === 'CONTRACT_SIGNED') {
    return `签署方已完成 RSA 数字签名。${detail.handwrittenSignatureAttached ? '同时附带了手写电子签名。' : ''}`;
  }

  if (entry.action === 'CONTRACT_REJECTED_BY_SIGNER') {
    return `签署方拒签并退回。原因：${detail.rejectReason || '未填写'}`;
  }

  if (entry.action === 'CONTRACT_ANCHORED_ONCHAIN') {
    return `合同摘要已写入 ${detail.anchorPlatform || 'Ganache'}，区块高度 ${detail.blockNumber ?? '未知'}。`;
  }

  if (entry.action === 'CONTRACT_INTEGRITY_VERIFIED') {
    return detail.matched ? '外部核验通过，摘要与系统存证一致。' : '外部核验失败，当前内容与系统存证不一致。';
  }

  return '系统记录了一条可追溯操作。';
}

function resolveLatestRejectReason(contract) {
  const rejectedEntry = [...(contract.auditTrail || [])]
    .reverse()
    .find((item) => item.action === 'CONTRACT_REJECTED_BY_SIGNER');

  if (!rejectedEntry?.detail?.rejectReason) {
    return '签署方未填写具体退回原因。';
  }

  return `退回原因：${rejectedEntry.detail.rejectReason}`;
}

function signedCount(contract) {
  return (contract.signatories || []).filter((item) => item.hasSigned).length;
}

function shortHash(hash) {
  if (!hash) {
    return '暂无';
  }

  return `${hash.slice(0, 12)}...${hash.slice(-8)}`;
}

function formatTime(value) {
  if (!value) {
    return '暂无';
  }

  return new Date(value).toLocaleString('zh-CN');
}

onMounted(() => {
  initializePage();
  startContractPolling();
});

onBeforeUnmount(() => {
  stopContractPolling();
});
</script>
<style scoped>
.dashboard-page {
  min-height: 100vh;
  padding: 32px;
  color: #18212f;
  background:
    radial-gradient(circle at top left, rgba(255, 214, 153, 0.35), transparent 22%),
    radial-gradient(circle at top right, rgba(93, 135, 255, 0.22), transparent 25%),
    linear-gradient(180deg, #fff8ef 0%, #f4f7fb 100%);
}

.hero,
.panel,
.overview-card,
.contract-card,
.dialog-card {
  border: 1px solid rgba(24, 33, 47, 0.08);
  box-shadow: 0 16px 48px rgba(23, 35, 61, 0.08);
}

.hero {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 24px;
  margin-bottom: 24px;
  padding: 28px;
  border-radius: 28px;
  background: rgba(255, 255, 255, 0.82);
  backdrop-filter: blur(14px);
}

.hero-actions,
.key-actions,
.fingerprint-actions,
.split-actions,
.dialog-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.eyebrow {
  margin: 0 0 8px;
  font-size: 12px;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: #8b5e34;
}

.hero h1,
.panel-head h2,
.contract-card h3,
.dialog-head h2 {
  margin: 0;
  font-family: Georgia, 'Times New Roman', serif;
}

.hero h1 {
  font-size: clamp(30px, 4vw, 48px);
}

.hero-text,
.panel-head p,
.card-head p,
.card-meta,
.chain-box,
.empty-state,
.sign-tip,
.timeline-head p,
.dialog-head p,
.fingerprint-hint,
.recipient-label {
  color: #556276;
}

.security-grid,
.overview-grid {
  display: grid;
  gap: 16px;
  margin-bottom: 24px;
}

.overview-grid {
  grid-template-columns: repeat(5, minmax(0, 1fr));
}

.key-panel {
  padding: 24px;
}

.key-status-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
  margin-bottom: 16px;
}

.key-status-item {
  display: grid;
  gap: 8px;
  padding: 16px;
  border-radius: 20px;
  background: linear-gradient(135deg, #eef4ff, #ffffff);
}

.key-status-item span {
  color: #5b6c7e;
  font-size: 13px;
}

.key-status-item strong {
  word-break: break-all;
}

.full-width {
  grid-column: 1 / -1;
}

.fingerprint {
  background: linear-gradient(135deg, #f5f8ff, #fefefe);
}

.fingerprint-hint {
  margin: 0;
  font-size: 12px;
  line-height: 1.6;
}

.overview-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 20px;
  border-radius: 24px;
  background: rgba(255, 255, 255, 0.88);
}

.overview-card strong {
  font-size: 32px;
  font-family: Georgia, 'Times New Roman', serif;
}

.warm { background: linear-gradient(135deg, #fff5e6, #ffffff); }
.gold { background: linear-gradient(135deg, #fff2d6, #ffffff); }
.blue { background: linear-gradient(135deg, #eaf1ff, #ffffff); }
.green { background: linear-gradient(135deg, #e8faf1, #ffffff); }
.rose { background: linear-gradient(135deg, #fff0f2, #ffffff); }

.content-grid {
  display: grid;
  grid-template-columns: 0.95fr 1.05fr;
  gap: 20px;
}

.panel {
  padding: 24px;
  border-radius: 28px;
  background: rgba(255, 255, 255, 0.88);
}

.panel-head {
  margin-bottom: 18px;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

label,
.reject-label {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 14px;
  color: #304055;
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
  border: 1px solid rgba(24, 33, 47, 0.12);
  border-radius: 16px;
  background: #fcfdff;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

input[readonly] {
  color: #64748b;
  background: #f8fafc;
}

input:focus,
textarea:focus {
  outline: none;
  border-color: #5177ff;
  box-shadow: 0 0 0 4px rgba(81, 119, 255, 0.12);
}

.full-span {
  grid-column: 1 / -1;
}

.primary-btn,
.ghost-btn,
.download-btn,
.icon-btn,
.danger-btn {
  cursor: pointer;
  border: none;
  border-radius: 999px;
  padding: 12px 18px;
  transition: transform 0.2s ease, opacity 0.2s ease;
}

.primary-btn {
  color: white;
  background: linear-gradient(135deg, #1b4d9b, #4f8cff);
}

.ghost-btn,
.icon-btn {
  color: #1d3557;
  background: rgba(29, 53, 87, 0.08);
}

.danger-btn {
  color: white;
  background: linear-gradient(135deg, #991b1b, #ef4444);
}

.compact-btn {
  padding: 10px 14px;
}

.download-btn {
  width: fit-content;
  color: white;
  background: linear-gradient(135deg, #0f766e, #10b981);
}

.icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 42px;
  height: 42px;
  padding: 0;
}

.icon-eye {
  position: relative;
  display: inline-block;
  width: 18px;
  height: 12px;
  border: 2px solid currentColor;
  border-radius: 50% / 60%;
}

.icon-eye::after {
  content: '';
  position: absolute;
  top: 50%;
  left: 50%;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: currentColor;
  transform: translate(-50%, -50%);
}

.icon-eye[data-open='false']::before {
  content: '';
  position: absolute;
  top: 50%;
  left: -3px;
  width: 22px;
  height: 2px;
  background: currentColor;
  transform: rotate(-24deg);
}

.primary-btn:hover,
.ghost-btn:hover,
.download-btn:hover,
.icon-btn:hover,
.danger-btn:hover {
  transform: translateY(-1px);
}

.primary-btn:disabled,
.ghost-btn:disabled,
.download-btn:disabled,
.icon-btn:disabled,
.danger-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
  transform: none;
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

.contract-list {
  display: grid;
  gap: 16px;
}

.contract-card {
  padding: 18px;
  border-radius: 22px;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.98), rgba(249, 251, 255, 0.94));
}

.card-head {
  display: flex;
  justify-content: space-between;
  gap: 16px;
}

.card-head p,
.card-meta,
.chain-box p,
.rejected-box p {
  margin: 6px 0 0;
}

.card-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 18px;
  margin-top: 14px;
  font-size: 13px;
}

.recipient-box,
.timeline-box {
  margin-top: 16px;
  padding: 14px;
  border-radius: 18px;
  background: #f8fbff;
}
.recipient-list {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 10px;
}

.recipient-chip {
  display: inline-flex;
  flex-direction: column;
  gap: 3px;
  padding: 10px 14px;
  border-radius: 16px;
  color: #1d3557;
  background: white;
  border: 1px solid rgba(81, 119, 255, 0.12);
}

.recipient-chip em {
  font-style: normal;
  color: #64748b;
  font-size: 12px;
}

.status-pill {
  align-self: flex-start;
  padding: 6px 12px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.05em;
}

.status-pill[data-status='DRAFT'] { color: #8b5e34; background: #fff4de; }
.status-pill[data-status='PENDING'] { color: #0f5ea8; background: #e8f1ff; }
.status-pill[data-status='SIGNED'] { color: #0f766e; background: #e6fffb; }
.status-pill[data-status='ONCHAIN'] { color: #14532d; background: #e9fce9; }
.status-pill[data-status='REJECTED'] { color: #991b1b; background: #fee2e2; }

.action-box {
  display: grid;
  gap: 12px;
  margin-top: 16px;
}

.sign-tip {
  margin: 0;
  padding: 12px 14px;
  border-radius: 16px;
  background: #f5f9ff;
}

.chain-box {
  display: grid;
  gap: 8px;
  margin-top: 16px;
  padding: 14px;
  border-radius: 18px;
  background: #effaf1;
}

.rejected-box {
  margin-top: 16px;
  padding: 14px;
  border-radius: 18px;
  background: #fff1f2;
  color: #881337;
}

.timeline-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
}

.timeline-head strong {
  color: #0f172a;
}

.timeline-head p {
  margin: 6px 0 0;
  font-size: 13px;
}

.timeline-list {
  display: grid;
  gap: 14px;
  margin-top: 16px;
}

.timeline-item {
  display: grid;
  grid-template-columns: 18px 1fr;
  gap: 14px;
}

.timeline-dot {
  position: relative;
  width: 18px;
  height: 18px;
  margin-top: 4px;
  border-radius: 50%;
  background: #4f8cff;
  box-shadow: 0 0 0 6px rgba(79, 140, 255, 0.12);
}

.timeline-dot::after {
  content: '';
  position: absolute;
  top: 18px;
  left: 50%;
  width: 2px;
  height: calc(100% + 18px);
  background: rgba(148, 163, 184, 0.3);
  transform: translateX(-50%);
}

.timeline-item:last-child .timeline-dot::after {
  display: none;
}

.timeline-dot[data-action='CONTRACT_REJECTED_BY_SIGNER'] {
  background: #ef4444;
  box-shadow: 0 0 0 6px rgba(239, 68, 68, 0.12);
}

.timeline-dot[data-action='CONTRACT_ANCHORED_ONCHAIN'] {
  background: #10b981;
  box-shadow: 0 0 0 6px rgba(16, 185, 129, 0.12);
}

.timeline-content {
  padding: 14px;
  border-radius: 18px;
  background: white;
  border: 1px solid rgba(148, 163, 184, 0.16);
}

.timeline-meta {
  display: flex;
  justify-content: space-between;
  gap: 16px;
}

.timeline-meta strong {
  color: #0f172a;
}

.timeline-meta span,
.timeline-content small {
  color: #64748b;
  font-size: 12px;
}

.timeline-content p {
  margin: 8px 0 10px;
  color: #475569;
  line-height: 1.7;
}

.empty-state {
  padding: 24px;
  border-radius: 20px;
  text-align: center;
  background: #f8fafc;
}

.modal-mask {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: rgba(15, 23, 42, 0.46);
  backdrop-filter: blur(8px);
}

.dialog-card {
  width: min(760px, 100%);
  padding: 24px;
  border-radius: 28px;
  background: linear-gradient(180deg, #ffffff, #f8fbff);
}

.reject-dialog {
  max-width: 620px;
}

.dialog-head {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 18px;
}

.dialog-head p {
  margin: 6px 0 0;
  line-height: 1.7;
}

.signature-board {
  padding: 14px;
  border: 1px dashed rgba(27, 77, 155, 0.25);
  border-radius: 24px;
  background: linear-gradient(180deg, #fafdff, #ffffff);
}

.signature-canvas {
  display: block;
  width: 100%;
  height: 220px;
  border-radius: 18px;
  background:
    linear-gradient(180deg, rgba(79, 140, 255, 0.08), rgba(79, 140, 255, 0)),
    repeating-linear-gradient(180deg, transparent 0, transparent 31px, rgba(15, 76, 129, 0.08) 32px);
  touch-action: none;
}

.signature-preview {
  display: grid;
  gap: 10px;
  min-height: 124px;
  margin-top: 16px;
  padding: 16px;
  border-radius: 22px;
  background: #f8fbff;
  color: #4f5d73;
}

.signature-preview.empty {
  place-items: center;
}

.signature-preview img {
  max-width: 100%;
  max-height: 140px;
  object-fit: contain;
  border-radius: 12px;
  background: white;
}

@media (max-width: 1200px) {
  .overview-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .key-status-grid,
  .content-grid,
  .form-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 900px) {
  .hero,
  .card-head,
  .timeline-head,
  .dialog-head {
    display: grid;
  }

  .hero-actions,
  .key-actions,
  .fingerprint-actions,
  .split-actions,
  .dialog-actions {
    display: grid;
  }

  .overview-grid {
    grid-template-columns: 1fr;
  }

  .timeline-item {
    grid-template-columns: 1fr;
  }

  .timeline-dot {
    display: none;
  }
}
</style>
