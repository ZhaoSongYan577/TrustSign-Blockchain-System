<template>
  <section class="admin-page">
    <header class="hero">
      <div>
        <p class="eyebrow">TrustSign Admin Console</p>
        <h1>管理员后台看板</h1>
        <p class="hero-text">
          用于从全局视角监控合同状态流转、签署进度、链上锚定结果与异常风险。阶段十开始，非管理员列表已按专属 ID 隔离，管理员仍保留全局审计视角。
        </p>
      </div>
      <div class="hero-actions">
        <select v-model="statusFilter">
          <option value="">全部状态</option>
          <option v-for="status in statuses" :key="status" :value="status">{{ status }}</option>
        </select>
        <button class="primary-btn" :disabled="loading" @click="loadContracts">
          {{ loading ? '刷新中...' : '刷新数据' }}
        </button>
      </div>
    </header>

    <section class="stats-grid">
      <article class="stat-card amber">
        <span>合同总数</span>
        <strong>{{ filteredContracts.length }}</strong>
      </article>
      <article class="stat-card blue">
        <span>待签署</span>
        <strong>{{ pendingCount }}</strong>
      </article>
      <article class="stat-card teal">
        <span>已签署</span>
        <strong>{{ signedCount }}</strong>
      </article>
      <article class="stat-card green">
        <span>已上链</span>
        <strong>{{ onChainCount }}</strong>
      </article>
      <article class="stat-card rose">
        <span>已拒签</span>
        <strong>{{ rejectedCount }}</strong>
      </article>
      <article class="stat-card steel">
        <span>异常关注</span>
        <strong>{{ alertContracts.length }}</strong>
      </article>
    </section>

    <section class="grid-layout">
      <article class="panel">
        <div class="panel-head">
          <h2>全局状态分布</h2>
          <p>管理员可据此观察系统当前各阶段合同的聚集情况。</p>
        </div>

        <div class="distribution-list">
          <div v-for="item in distributionItems" :key="item.label" class="distribution-row">
            <div>
              <strong>{{ item.label }}</strong>
              <p>{{ item.description }}</p>
            </div>
            <span>{{ item.value }}</span>
          </div>
        </div>
      </article>

      <article class="panel alert-panel">
        <div class="panel-head">
          <h2>重点监控</h2>
          <p>以下记录可视为管理员优先关注对象。</p>
        </div>

        <div v-if="alertContracts.length" class="alert-list">
          <article v-for="contract in alertContracts" :key="contract.id" class="alert-card">
            <span class="tag" :data-status="contract.status">{{ contract.status }}</span>
            <h3>{{ contract.title }}</h3>
            <p>{{ contract.contractNo }}</p>
            <p>原因：{{ resolveAlertReason(contract) }}</p>
          </article>
        </div>
        <div v-else class="empty-state">当前没有需要重点关注的合同。</div>
      </article>
    </section>

    <section class="panel timeline-panel">
      <div class="panel-head">
        <h2>全局审计时间轴</h2>
        <p>参考成熟签约平台的审计追踪思路，把最近关键操作按时间倒序汇总展示。</p>
      </div>

      <div v-if="auditTimeline.length" class="timeline-list">
        <article v-for="entry in auditTimeline" :key="entry.eventKey" class="timeline-item">
          <span class="timeline-dot" :data-action="entry.action"></span>
          <div class="timeline-content">
            <div class="timeline-meta">
              <strong>{{ resolveAuditLabel(entry) }}</strong>
              <span>{{ formatTime(entry.createdAt) }}</span>
            </div>
            <p>{{ resolveAuditDescription(entry) }}</p>
            <small>{{ entry.contractTitle }} · {{ entry.contractNo }} · {{ entry.actorUserId || 'system' }}</small>
          </div>
        </article>
      </div>
      <div v-else class="empty-state">当前还没有可展示的审计记录。</div>
    </section>

    <section class="panel table-panel">
      <div class="panel-head">
        <h2>全局合同监控表</h2>
        <p>用于查看每一份合同的当前状态、发起人专属 ID、定向签署进度与链上锚定结果。</p>
      </div>

      <p v-if="errorMessage" class="feedback error">{{ errorMessage }}</p>

      <div class="table-shell">
        <table>
          <thead>
            <tr>
              <th>合同编号</th>
              <th>标题</th>
              <th>状态</th>
              <th>发起人</th>
              <th>发起人专属 ID</th>
              <th>签署进度</th>
              <th>哈希摘要</th>
              <th>链上记录</th>
              <th>更新时间</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="contract in filteredContracts" :key="contract.id">
              <td>{{ contract.contractNo }}</td>
              <td>{{ contract.title }}</td>
              <td>
                <span class="tag" :data-status="contract.status">{{ contract.status }}</span>
              </td>
              <td>{{ contract.creatorUsername || '未知账号' }}</td>
              <td>{{ contract.creatorUserId }}</td>
              <td>{{ getSignedProgress(contract) }}</td>
              <td>{{ shortHash(contract.latestHash) }}</td>
              <td>{{ resolveChainLabel(contract) }}</td>
              <td>{{ formatTime(contract.updatedAt) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </section>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import { getContractList } from '../../api/contract';

const statuses = ['DRAFT', 'PENDING', 'SIGNED', 'ONCHAIN', 'FULFILLED', 'TERMINATED', 'REVOKED', 'REJECTED'];

const contracts = ref([]);
const loading = ref(false);
const errorMessage = ref('');
const statusFilter = ref('');

const filteredContracts = computed(() => {
  if (!statusFilter.value) {
    return contracts.value;
  }

  return contracts.value.filter((item) => item.status === statusFilter.value);
});

const pendingCount = computed(() => contracts.value.filter((item) => item.status === 'PENDING').length);
const signedCount = computed(() => contracts.value.filter((item) => item.status === 'SIGNED').length);
const onChainCount = computed(() => contracts.value.filter((item) => item.status === 'ONCHAIN').length);
const rejectedCount = computed(() => contracts.value.filter((item) => item.status === 'REJECTED').length);

const alertContracts = computed(() => {
  return contracts.value.filter((contract) => {
    return ['SIGNED', 'TERMINATED', 'REVOKED', 'REJECTED'].includes(contract.status);
  });
});

const distributionItems = computed(() => [
  {
    label: '草稿 DRAFT',
    value: contracts.value.filter((item) => item.status === 'DRAFT').length,
    description: '代表用户仅完成了合同创建，尚未发起签署流程。'
  },
  {
    label: '待签署 PENDING',
    value: pendingCount.value,
    description: '代表至少还有一位定向签署人未完成签名。'
  },
  {
    label: '已签署 SIGNED',
    value: signedCount.value,
    description: '代表所有定向签署人均已签名，可继续推进链上锚定。'
  },
  {
    label: '已上链 ONCHAIN',
    value: onChainCount.value,
    description: '代表摘要已完成链上存证，是系统最核心的可信记录阶段。'
  },
  {
    label: '已拒签 REJECTED',
    value: rejectedCount.value,
    description: '代表合同被签署人明确退回，通常需要重新修订并再次发起。'
  }
]);

const auditTimeline = computed(() => {
  return contracts.value
    .flatMap((contract) => {
      return (contract.auditTrail || []).map((entry, index) => ({
        ...entry,
        contractNo: contract.contractNo,
        contractTitle: contract.title,
        eventKey: `${contract.id}-${entry.action}-${entry.createdAt}-${index}`
      }));
    })
    .sort((left, right) => new Date(right.createdAt) - new Date(left.createdAt))
    .slice(0, 12);
});

async function loadContracts() {
  loading.value = true;
  errorMessage.value = '';

  try {
    const response = await getContractList();
    contracts.value = response.data || [];
  } catch (error) {
    errorMessage.value = error.message || '管理员数据加载失败。';
  } finally {
    loading.value = false;
  }
}

function getSignedProgress(contract) {
  const signatories = contract.signatories || [];
  const signedNumber = signatories.filter((item) => item.hasSigned).length;
  return `${signedNumber}/${signatories.length}`;
}

function shortHash(hash) {
  if (!hash) {
    return '暂无';
  }

  return `${hash.slice(0, 10)}...${hash.slice(-6)}`;
}

function resolveChainLabel(contract) {
  if (!contract.onChainRecord) {
    return '未上链';
  }

  return `${contract.onChainRecord.anchorPlatform || 'Ganache'} / ${shortHash(contract.onChainRecord.txHash || '')}`;
}

function resolveAlertReason(contract) {
  if (contract.status === 'SIGNED') {
    return '已完成签署但尚未完成链上锚定。';
  }

  if (contract.status === 'TERMINATED') {
    return '合同已被终止，建议复核业务终止原因。';
  }

  if (contract.status === 'REJECTED') {
    return '合同被签署人拒签/退回，建议查看审计时间轴中的具体原因。';
  }

  return '合同已撤销，建议检查撤销操作是否符合流程。';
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
    return `已按专属 ID 定向发送给 ${detail.signatoryCount || 0} 位签署方。`;
  }

  if (entry.action === 'CONTRACT_STATUS_CHANGED') {
    return `状态从 ${detail.fromStatus || '未知'} 变更为 ${detail.toStatus || '未知'}。${detail.reason ? `原因：${detail.reason}` : ''}`;
  }

  if (entry.action === 'CONTRACT_SIGNED') {
    return `签署方已完成 RSA 签名。${detail.handwrittenSignatureAttached ? '同时附带手写签名。' : ''}`;
  }

  if (entry.action === 'CONTRACT_REJECTED_BY_SIGNER') {
    return `签署方拒签并退回。原因：${detail.rejectReason || '未填写'}`;
  }

  if (entry.action === 'CONTRACT_ANCHORED_ONCHAIN') {
    return `合同摘要已写入 ${detail.anchorPlatform || 'Ganache'}，区块高度 ${detail.blockNumber ?? '未知'}。`;
  }

  if (entry.action === 'CONTRACT_INTEGRITY_VERIFIED') {
    return detail.matched ? '外部核验通过。' : '外部核验失败，存在篡改风险。';
  }

  return '系统记录了一条可追溯操作。';
}

function formatTime(value) {
  if (!value) {
    return '暂无';
  }

  return new Date(value).toLocaleString('zh-CN');
}

onMounted(() => {
  loadContracts();
});
</script>

<style scoped>
.admin-page {
  min-height: 100vh;
  padding: 32px;
  color: #1c2430;
  background:
    radial-gradient(circle at top right, rgba(102, 179, 255, 0.2), transparent 20%),
    radial-gradient(circle at bottom left, rgba(255, 183, 120, 0.22), transparent 24%),
    linear-gradient(180deg, #f5f8fd 0%, #eef2f8 100%);
}

.hero,
.panel,
.stat-card,
.alert-card,
.timeline-content {
  border: 1px solid rgba(22, 33, 56, 0.08);
  box-shadow: 0 20px 48px rgba(28, 36, 48, 0.08);
}

.hero {
  display: flex;
  justify-content: space-between;
  gap: 24px;
  margin-bottom: 24px;
  padding: 28px;
  border-radius: 28px;
  background: rgba(255, 255, 255, 0.88);
}

.eyebrow {
  margin: 0 0 8px;
  font-size: 12px;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: #2667a5;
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
.distribution-row p,
.alert-card p,
.empty-state,
.timeline-content p {
  color: #576477;
}

.hero-actions {
  display: flex;
  gap: 12px;
  align-items: center;
}

.hero-actions select,
.primary-btn {
  height: 46px;
  border-radius: 999px;
  font: inherit;
}

.hero-actions select {
  padding: 0 16px;
  border: 1px solid rgba(22, 33, 56, 0.14);
  background: white;
}

.primary-btn {
  border: none;
  padding: 0 18px;
  color: white;
  cursor: pointer;
  background: linear-gradient(135deg, #083f88, #2a80ff);
}

.primary-btn:disabled {
  opacity: 0.7;
  cursor: not-allowed;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 24px;
}

.stat-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 20px;
  border-radius: 24px;
  background: rgba(255, 255, 255, 0.92);
}

.stat-card strong {
  font-size: 34px;
  font-family: Georgia, 'Times New Roman', serif;
}

.amber { background: linear-gradient(135deg, #fff6e7, #fff); }
.blue { background: linear-gradient(135deg, #e9f2ff, #fff); }
.teal { background: linear-gradient(135deg, #e7fffa, #fff); }
.green { background: linear-gradient(135deg, #eaf9ef, #fff); }
.rose { background: linear-gradient(135deg, #fff0f2, #fff); }
.steel { background: linear-gradient(135deg, #f2f6fb, #fff); }

.grid-layout {
  display: grid;
  grid-template-columns: 0.9fr 1.1fr;
  gap: 20px;
  margin-bottom: 20px;
}

.panel {
  padding: 24px;
  border-radius: 28px;
  background: rgba(255, 255, 255, 0.9);
}

.panel-head {
  margin-bottom: 18px;
}

.distribution-list,
.alert-list,
.timeline-list {
  display: grid;
  gap: 14px;
}

.distribution-row,
.alert-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  padding: 16px;
  border-radius: 18px;
  background: #f8fbff;
}

.alert-card {
  display: block;
}

.alert-card h3 {
  margin: 12px 0 8px;
}

.tag {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 6px 12px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
}

.tag[data-status='DRAFT'] { color: #8b5e34; background: #fff4de; }
.tag[data-status='PENDING'] { color: #125ba4; background: #e8f1ff; }
.tag[data-status='SIGNED'] { color: #0f766e; background: #e8fffb; }
.tag[data-status='ONCHAIN'] { color: #166534; background: #ebfaeb; }
.tag[data-status='TERMINATED'] { color: #b45309; background: #fff7ed; }
.tag[data-status='REVOKED'] { color: #b91c1c; background: #fef2f2; }
.tag[data-status='FULFILLED'] { color: #14532d; background: #ecfdf3; }
.tag[data-status='REJECTED'] { color: #991b1b; background: #fee2e2; }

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
  line-height: 1.7;
}

.table-shell {
  overflow-x: auto;
}

.table-panel table {
  width: 100%;
  border-collapse: collapse;
}

.table-panel th,
.table-panel td {
  padding: 14px 12px;
  border-bottom: 1px solid rgba(22, 33, 56, 0.08);
  text-align: left;
  white-space: nowrap;
}

.table-panel th {
  color: #4f5d73;
  font-size: 13px;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.feedback.error,
.empty-state {
  padding: 14px;
  border-radius: 16px;
}

.feedback.error {
  color: #991b1b;
  background: #fef2f2;
}

.empty-state {
  text-align: center;
  background: #f8fafc;
}

@media (max-width: 1280px) {
  .stats-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .grid-layout {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 980px) {
  .stats-grid,
  .hero {
    display: grid;
  }

  .hero-actions {
    flex-wrap: wrap;
  }

  .timeline-item {
    grid-template-columns: 1fr;
  }

  .timeline-dot {
    display: none;
  }
}
</style>
