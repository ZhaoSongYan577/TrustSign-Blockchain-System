/**
 * TrustSign 合同服务层
 *
 * 阶段十补充：
 * 1. 合同定向发起正式切换到用户专属 ID
 * 2. 非管理员合同列表严格按用户专属 ID 做隔离
 * 3. 新增签署人拒签/退回流转
 * 4. 保留手写签名、PDF 证书、Ganache 真实上链能力
 */

const fs = require('fs/promises');
const path = require('path');
const { Op } = require('sequelize');

const { Contract, User } = require('../models');
const {
  CONTRACT_STATUS,
  assertStatusTransition,
  isTerminalStatus
} = require('../constants/contract-status');
const { encrypt } = require('../crypto/aes/aes256');
const { createHashProof, hashToHex } = require('../crypto/hash/sha256');
const { signPayload } = require('../crypto/rsa/rsa-sign');
const { getManagedPrivateKeyForUser } = require('./auth.service');
const { anchorHashOnChain } = require('./blockchain.service');
const { generateContractCertificatePdf } = require('./certificate.service');

function createServiceError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function getAesSecretKey() {
  return process.env.CONTRACT_AES_KEY || process.env.AES_SECRET_KEY;
}

function getCurrentPublicUserId(currentUser) {
  return currentUser?.publicUserId ? String(currentUser.publicUserId).trim().toUpperCase() : '';
}

function getCurrentUsername(currentUser) {
  return currentUser?.username ? String(currentUser.username).trim() : '';
}

function getActorIdentity(currentUser) {
  if (!currentUser) {
    return 'system';
  }

  const publicUserId = getCurrentPublicUserId(currentUser);
  const username = getCurrentUsername(currentUser);

  if (publicUserId && username) {
    return `${username} (${publicUserId})`;
  }

  return username || publicUserId || 'system';
}

function normalizeDedicatedUserId(userId) {
  return String(userId || '').trim().toUpperCase();
}

function normalizeHandwrittenSignatureImage(handwrittenSignatureImage) {
  if (!handwrittenSignatureImage) {
    return null;
  }

  const normalizedImage = String(handwrittenSignatureImage).trim();

  if (!/^data:image\/(png|jpeg|jpg);base64,/i.test(normalizedImage)) {
    throw createServiceError('手写电子签名图片必须是 PNG 或 JPEG 的 Base64 Data URL。');
  }

  return normalizedImage;
}

function generateContractNo() {
  const now = new Date();
  const datePart = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0')
  ].join('');
  const timePart = [
    String(now.getHours()).padStart(2, '0'),
    String(now.getMinutes()).padStart(2, '0'),
    String(now.getSeconds()).padStart(2, '0')
  ].join('');
  const randomPart = String(Math.floor(Math.random() * 10000)).padStart(4, '0');

  return `TS-${datePart}-${timePart}-${randomPart}`;
}

async function normalizeSignatories(signatories, currentUser) {
  if (!Array.isArray(signatories) || signatories.length === 0) {
    throw createServiceError('至少需要配置一位签署人。');
  }

  const creatorPublicUserId = getCurrentPublicUserId(currentUser);
  const normalizedInputs = signatories.map((item) => {
    if (typeof item === 'string') {
      return {
        userId: normalizeDedicatedUserId(item),
        displayName: null
      };
    }

    return {
      userId: normalizeDedicatedUserId(item.userId),
      displayName: item.displayName ? String(item.displayName).trim() : null
    };
  });

  const invalidSignatory = normalizedInputs.find((item) => !item.userId);
  if (invalidSignatory) {
    throw createServiceError('签署方必须填写有效的专属 ID。');
  }

  if (normalizedInputs.some((item) => !/^TSU-\d{6,}$/i.test(item.userId))) {
    throw createServiceError('签署方专属 ID 格式错误，示例：TSU-000002。');
  }

  if (normalizedInputs.some((item) => item.userId === creatorPublicUserId)) {
    throw createServiceError('发起人不能把自己作为“对方签署人”再次定向发送。');
  }

  const uniqueUserIds = new Set(normalizedInputs.map((item) => item.userId));
  if (uniqueUserIds.size !== normalizedInputs.length) {
    throw createServiceError('签署方专属 ID 存在重复，请去重后再提交。');
  }

  const resolvedUsers = await User.findAll({
    where: {
      publicUserId: {
        [Op.in]: [...uniqueUserIds]
      }
    }
  });

  if (resolvedUsers.length !== normalizedInputs.length) {
    const resolvedMap = new Set(resolvedUsers.map((user) => normalizeDedicatedUserId(user.publicUserId)));
    const missingIds = normalizedInputs
      .map((item) => item.userId)
      .filter((userId) => !resolvedMap.has(userId));

    throw createServiceError(`以下签署方专属 ID 不存在：${missingIds.join('、')}`);
  }

  const userMap = new Map(
    resolvedUsers.map((user) => [normalizeDedicatedUserId(user.publicUserId), user])
  );

  return normalizedInputs.map((item) => {
    const user = userMap.get(item.userId);

    return {
      userId: item.userId,
      username: user.username,
      displayName: item.displayName || user.username,
      decisionStatus: 'PENDING',
      hasSigned: false,
      signedAt: null,
      rejectedAt: null,
      rejectReason: null
    };
  });
}

function buildHashProofRecord(content) {
  const hashProof = createHashProof(content);

  return {
    algorithm: hashProof.algorithm,
    hashValue: hashProof.hashHex,
    hashBase64: hashProof.hashBase64,
    generatedAt: hashProof.generatedAt,
    proofStatus: 'ACTIVE'
  };
}

function sanitizeContract(contract) {
  const plainContract = typeof contract.get === 'function'
    ? contract.get({ plain: true })
    : contract;

  return {
    ...plainContract,
    hashProofs: Array.isArray(plainContract.hashProofs) ? plainContract.hashProofs : [],
    signatories: Array.isArray(plainContract.signatories) ? plainContract.signatories : [],
    signatures: Array.isArray(plainContract.signatures) ? plainContract.signatures : [],
    auditTrail: Array.isArray(plainContract.auditTrail) ? plainContract.auditTrail : [],
    onChainRecord: plainContract.onChainRecord || null
  };
}

function isCreatorForCurrentUser(contract, currentUser) {
  const publicUserId = getCurrentPublicUserId(currentUser);
  const username = getCurrentUsername(currentUser);

  return contract.creatorUserId === publicUserId || contract.creatorUserId === username;
}

function doesSignatoryMatchUser(signatory, currentUser) {
  const publicUserId = getCurrentPublicUserId(currentUser);
  const username = getCurrentUsername(currentUser);

  return signatory?.userId === publicUserId || signatory?.userId === username || signatory?.username === username;
}

function hasContractAccess(contract, currentUser) {
  if (!currentUser) {
    return false;
  }

  if (currentUser.role === 'ADMIN') {
    return true;
  }

  const signatories = Array.isArray(contract.signatories) ? contract.signatories : [];

  return isCreatorForCurrentUser(contract, currentUser) || signatories.some((item) => doesSignatoryMatchUser(item, currentUser));
}

function assertContractAccess(contract, currentUser) {
  if (!hasContractAccess(contract, currentUser)) {
    throw createServiceError('当前用户无权访问该合同。', 403);
  }
}

function assertCreatorOrAdmin(contract, currentUser, message) {
  if (!currentUser) {
    throw createServiceError('当前未登录。', 401);
  }

  if (currentUser.role === 'ADMIN') {
    return;
  }

  if (!isCreatorForCurrentUser(contract, currentUser)) {
    throw createServiceError(message, 403);
  }
}

function appendAuditTrail(contract, action, actorUserId, detail = {}) {
  const auditTrail = Array.isArray(contract.auditTrail) ? [...contract.auditTrail] : [];

  auditTrail.push({
    action,
    actorUserId: actorUserId || 'system',
    detail,
    createdAt: new Date().toISOString()
  });

  contract.auditTrail = auditTrail;
}

function updateContractStatus(contract, nextStatus, actorUserId, detail = {}) {
  const previousStatus = contract.status;

  assertStatusTransition(previousStatus, nextStatus);

  contract.status = nextStatus;

  if (nextStatus === CONTRACT_STATUS.PENDING) {
    contract.submittedAt = new Date();
  }

  if (nextStatus === CONTRACT_STATUS.SIGNED) {
    contract.signCompletedAt = new Date();
    contract.isLocked = true;
  }

  if (nextStatus === CONTRACT_STATUS.ONCHAIN) {
    contract.onChainAt = new Date();
    contract.isLocked = true;
  }

  if (nextStatus === CONTRACT_STATUS.FULFILLED) {
    contract.fulfilledAt = new Date();
    contract.isLocked = true;
  }

  if (nextStatus === CONTRACT_STATUS.TERMINATED) {
    contract.terminatedAt = new Date();
    contract.isLocked = true;
  }

  if (nextStatus === CONTRACT_STATUS.REVOKED) {
    contract.revokedAt = new Date();
    contract.isLocked = true;
  }

  if (nextStatus === CONTRACT_STATUS.REJECTED) {
    contract.isLocked = true;
  }

  appendAuditTrail(contract, 'CONTRACT_STATUS_CHANGED', actorUserId, {
    fromStatus: previousStatus,
    toStatus: nextStatus,
    ...detail
  });
}

async function getContractEntityOrThrow(contractId, currentUser, options = {}) {
  const { enforceAccess = true } = options;
  const contract = await Contract.findByPk(contractId);

  if (!contract) {
    throw createServiceError(`未找到合同：${contractId}`, 404);
  }

  if (enforceAccess) {
    assertContractAccess(contract, currentUser);
  }

  return contract;
}

async function createContract(payload = {}, currentUser) {
  const { title, description, content, signatories } = payload;

  if (!currentUser) {
    throw createServiceError('当前未登录，无法创建合同。', 401);
  }

  if (!title || !String(title).trim()) {
    throw createServiceError('合同标题不能为空。');
  }

  if (!content || !String(content).trim()) {
    throw createServiceError('合同正文不能为空。');
  }

  const creatorPublicUserId = getCurrentPublicUserId(currentUser);
  if (!creatorPublicUserId) {
    throw createServiceError('当前用户缺少专属 ID，无法发起定向合同。', 500);
  }

  const normalizedContent = String(content).trim();
  const normalizedSignatories = await normalizeSignatories(signatories, currentUser);
  const encryptedPayload = encrypt(normalizedContent, getAesSecretKey());
  const hashProofRecord = buildHashProofRecord(normalizedContent);

  const contract = await Contract.create({
    contractNo: generateContractNo(),
    title: String(title).trim(),
    description: description ? String(description).trim() : '',
    creatorUserId: creatorPublicUserId,
    creatorUsername: getCurrentUsername(currentUser),
    status: CONTRACT_STATUS.DRAFT,
    encryptedContent: encryptedPayload.ciphertext,
    contentIv: encryptedPayload.iv,
    contentAuthTag: encryptedPayload.authTag,
    encryptionAlgorithm: encryptedPayload.algorithm,
    hashAlgorithm: hashProofRecord.algorithm,
    latestHash: hashProofRecord.hashValue,
    hashProofs: [hashProofRecord],
    signatories: normalizedSignatories,
    signatures: [],
    signatureAlgorithm: 'RSA-SHA256',
    onChainRecord: null,
    auditTrail: [],
    versionNo: 1,
    isLocked: false
  });

  appendAuditTrail(contract, 'CONTRACT_CREATED', getActorIdentity(currentUser), {
    contractNo: contract.contractNo,
    creatorPublicUserId,
    creatorUsername: getCurrentUsername(currentUser),
    targetPublicUserIds: normalizedSignatories.map((item) => item.userId),
    hashValue: contract.latestHash,
    signatoryCount: normalizedSignatories.length
  });

  await contract.save();

  return sanitizeContract(contract);
}

async function listContracts(filters = {}, currentUser) {
  if (!currentUser) {
    throw createServiceError('当前未登录，无法查询合同列表。', 401);
  }

  const { status } = filters;
  const contracts = await Contract.findAll({
    order: [['createdAt', 'DESC']]
  });

  return contracts
    .filter((contract) => hasContractAccess(contract, currentUser))
    .filter((contract) => {
      if (!status) {
        return true;
      }

      return contract.status === String(status).trim();
    })
    .map((contract) => sanitizeContract(contract));
}

async function getContractById(contractId, currentUser) {
  const contract = await getContractEntityOrThrow(contractId, currentUser);
  return sanitizeContract(contract);
}

async function submitContractForSign(contractId, currentUser) {
  const contract = await getContractEntityOrThrow(contractId, currentUser);

  assertCreatorOrAdmin(contract, currentUser, '只有合同发起人或管理员才能提交签署。');

  if (contract.status !== CONTRACT_STATUS.DRAFT) {
    throw createServiceError('只有草稿状态的合同才能提交签署。');
  }

  if (!Array.isArray(contract.signatories) || contract.signatories.length === 0) {
    throw createServiceError('合同未配置签署人，无法提交签署。');
  }

  updateContractStatus(contract, CONTRACT_STATUS.PENDING, getActorIdentity(currentUser), {
    reason: '合同已定向发送给签署方，进入待签署状态'
  });

  await contract.save();
  return sanitizeContract(contract);
}

async function signContract(contractId, payload = {}, currentUser) {
  const contract = await getContractEntityOrThrow(contractId, currentUser);

  if (contract.status !== CONTRACT_STATUS.PENDING) {
    throw createServiceError('只有待签署状态的合同才能执行签名。');
  }

  const signatories = Array.isArray(contract.signatories) ? [...contract.signatories] : [];
  const signatoryIndex = signatories.findIndex((item) => doesSignatoryMatchUser(item, currentUser));

  if (signatoryIndex === -1) {
    throw createServiceError('当前登录用户不是该合同的定向签署方。', 403);
  }

  if (signatories[signatoryIndex].hasSigned) {
    throw createServiceError('当前签署人已完成签名，请勿重复签署。');
  }

  if (signatories[signatoryIndex].decisionStatus === 'REJECTED') {
    throw createServiceError('当前签署人已经拒签，无法再次签署。');
  }

  const privateKey = payload.privateKey && String(payload.privateKey).trim()
    ? String(payload.privateKey).trim()
    : await getManagedPrivateKeyForUser(currentUser);
  const handwrittenSignatureImage = normalizeHandwrittenSignatureImage(payload.handwrittenSignatureImage);
  const signatureResult = signPayload(contract.latestHash, privateKey);

  signatories[signatoryIndex] = {
    ...signatories[signatoryIndex],
    decisionStatus: 'SIGNED',
    hasSigned: true,
    signedAt: signatureResult.signedAt,
    rejectedAt: null,
    rejectReason: null
  };

  const signatures = Array.isArray(contract.signatures) ? [...contract.signatures] : [];
  signatures.push({
    signerUserId: signatories[signatoryIndex].userId,
    signerUsername: getCurrentUsername(currentUser),
    signerDisplayName: signatories[signatoryIndex].displayName,
    signature: signatureResult.signature,
    signatureAlgorithm: signatureResult.algorithm,
    signedPayloadHash: contract.latestHash,
    signedAt: signatureResult.signedAt,
    handwrittenSignatureImage
  });

  contract.signatories = signatories;
  contract.signatures = signatures;

  appendAuditTrail(contract, 'CONTRACT_SIGNED', getActorIdentity(currentUser), {
    signerPublicUserId: signatories[signatoryIndex].userId,
    signerUsername: getCurrentUsername(currentUser),
    signedPayloadHash: contract.latestHash,
    signatureAlgorithm: signatureResult.algorithm,
    handwrittenSignatureAttached: Boolean(handwrittenSignatureImage)
  });

  const allSigned = signatories.every((item) => item.hasSigned);
  if (allSigned) {
    updateContractStatus(contract, CONTRACT_STATUS.SIGNED, getActorIdentity(currentUser), {
      reason: '全部定向签署人已完成 RSA 数字签名'
    });
  }

  await contract.save();
  return sanitizeContract(contract);
}

async function rejectContract(contractId, payload = {}, currentUser) {
  const contract = await getContractEntityOrThrow(contractId, currentUser);

  if (contract.status !== CONTRACT_STATUS.PENDING) {
    throw createServiceError('只有待签署状态的合同才能执行拒签/退回。');
  }

  const rejectReason = payload.reason ? String(payload.reason).trim() : '';
  if (!rejectReason) {
    throw createServiceError('拒签/退回时必须填写原因。');
  }

  const signatories = Array.isArray(contract.signatories) ? [...contract.signatories] : [];
  const signatoryIndex = signatories.findIndex((item) => doesSignatoryMatchUser(item, currentUser));

  if (signatoryIndex === -1) {
    throw createServiceError('当前登录用户不是该合同的定向签署方。', 403);
  }

  if (signatories[signatoryIndex].hasSigned) {
    throw createServiceError('当前签署人已完成签署，不能再拒签。');
  }

  signatories[signatoryIndex] = {
    ...signatories[signatoryIndex],
    decisionStatus: 'REJECTED',
    rejectedAt: new Date().toISOString(),
    rejectReason
  };

  contract.signatories = signatories;

  appendAuditTrail(contract, 'CONTRACT_REJECTED_BY_SIGNER', getActorIdentity(currentUser), {
    signerPublicUserId: signatories[signatoryIndex].userId,
    signerUsername: getCurrentUsername(currentUser),
    rejectReason
  });

  updateContractStatus(contract, CONTRACT_STATUS.REJECTED, getActorIdentity(currentUser), {
    reason: rejectReason
  });

  await contract.save();
  return sanitizeContract(contract);
}

async function anchorContractOnChain(contractId, payload = {}, currentUser) {
  const contract = await getContractEntityOrThrow(contractId, currentUser);

  assertCreatorOrAdmin(contract, currentUser, '只有合同发起人或管理员才能执行上链锚定。');

  if (contract.status !== CONTRACT_STATUS.SIGNED) {
    throw createServiceError('只有已签署完成的合同才能执行上链存证。');
  }

  const chainRecord = await anchorHashOnChain(contract.latestHash);

  updateContractStatus(contract, CONTRACT_STATUS.ONCHAIN, getActorIdentity(currentUser), {
    reason: '合同哈希摘要已真实写入 Ganache 区块链'
  });

  contract.onChainRecord = {
    ...chainRecord,
    anchorId: chainRecord.txHash,
    rawHashHex: contract.latestHash
  };

  appendAuditTrail(contract, 'CONTRACT_ANCHORED_ONCHAIN', getActorIdentity(currentUser), {
    txHash: contract.onChainRecord.txHash,
    anchorPlatform: contract.onChainRecord.anchorPlatform,
    anchoredHash: contract.onChainRecord.anchoredHash,
    blockNumber: contract.onChainRecord.blockNumber
  });

  await contract.save();
  return sanitizeContract(contract);
}

async function revokeContract(contractId, payload = {}, currentUser) {
  const contract = await getContractEntityOrThrow(contractId, currentUser);

  assertCreatorOrAdmin(contract, currentUser, '只有合同发起人或管理员才能撤销合同。');

  if (isTerminalStatus(contract.status)) {
    throw createServiceError('终态合同不允许重复撤销。');
  }

  updateContractStatus(contract, CONTRACT_STATUS.REVOKED, getActorIdentity(currentUser), {
    reason: payload.reason ? String(payload.reason).trim() : '合同已撤销'
  });

  await contract.save();
  return sanitizeContract(contract);
}

async function terminateContract(contractId, payload = {}, currentUser) {
  const contract = await getContractEntityOrThrow(contractId, currentUser);

  assertCreatorOrAdmin(contract, currentUser, '只有合同发起人或管理员才能终止合同。');

  if (isTerminalStatus(contract.status)) {
    throw createServiceError('终态合同不允许重复终止。');
  }

  updateContractStatus(contract, CONTRACT_STATUS.TERMINATED, getActorIdentity(currentUser), {
    reason: payload.reason ? String(payload.reason).trim() : '合同已终止'
  });

  await contract.save();
  return sanitizeContract(contract);
}

async function fulfillContract(contractId, payload = {}, currentUser) {
  const contract = await getContractEntityOrThrow(contractId, currentUser);

  assertCreatorOrAdmin(contract, currentUser, '只有合同发起人或管理员才能标记履约完成。');

  if (contract.status !== CONTRACT_STATUS.ONCHAIN) {
    throw createServiceError('只有已上链合同才能标记为履约完成。');
  }

  updateContractStatus(contract, CONTRACT_STATUS.FULFILLED, getActorIdentity(currentUser), {
    reason: payload.note ? String(payload.note).trim() : '合同已履约完成'
  });

  await contract.save();
  return sanitizeContract(contract);
}

async function verifyContractIntegrity(contractId, payload = {}) {
  const contract = await getContractEntityOrThrow(contractId, null, {
    enforceAccess: false
  });
  const { filePath, rawContent, hashValue, actorUserId } = payload;

  let calculatedHash = null;
  let evidenceSource = null;
  let resolvedFilePath = null;

  if (filePath) {
    resolvedFilePath = path.resolve(String(filePath));
    const fileBuffer = await fs.readFile(resolvedFilePath);
    calculatedHash = hashToHex(fileBuffer);
    evidenceSource = 'FILE';
  } else if (rawContent !== undefined && rawContent !== null) {
    calculatedHash = hashToHex(String(rawContent));
    evidenceSource = 'RAW_CONTENT';
  } else if (hashValue) {
    calculatedHash = String(hashValue).trim().toLowerCase();
    evidenceSource = 'HASH_VALUE';
  } else {
    throw createServiceError('防篡改校验必须传入 filePath、rawContent 或 hashValue 之一。');
  }

  const matched = calculatedHash === contract.latestHash;

  appendAuditTrail(contract, 'CONTRACT_INTEGRITY_VERIFIED', actorUserId || 'system', {
    evidenceSource,
    matched,
    calculatedHash,
    resolvedFilePath
  });

  await contract.save();

  return {
    contractId: contract.id,
    contractNo: contract.contractNo,
    contractStatus: contract.status,
    storedHash: contract.latestHash,
    calculatedHash,
    matched,
    evidenceSource,
    resolvedFilePath,
    verifiedAt: new Date().toISOString(),
    message: matched
      ? '防篡改校验通过：当前文件或内容与系统存证一致。'
      : '防篡改校验失败：当前文件或内容与系统存证不一致，存在被篡改风险。'
  };
}

async function downloadContractCertificate(contractId, currentUser) {
  const contract = await getContractEntityOrThrow(contractId, currentUser);

  if (contract.status !== CONTRACT_STATUS.ONCHAIN) {
    throw createServiceError('只有已上链合同才能下载 PDF 防伪证书。');
  }

  return generateContractCertificatePdf(contract);
}

module.exports = {
  createContract,
  listContracts,
  getContractById,
  submitContractForSign,
  signContract,
  rejectContract,
  anchorContractOnChain,
  revokeContract,
  terminateContract,
  fulfillContract,
  verifyContractIntegrity,
  downloadContractCertificate
};
