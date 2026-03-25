/**
 * TrustSign 合同状态常量定义
 *
 * 本文件是阶段三“全生命周期业务”的状态机基础。
 * 阶段十补充：
 * - REJECTED：签署人明确拒签/退回
 */

const CONTRACT_STATUS = Object.freeze({
  DRAFT: 'DRAFT',
  PENDING: 'PENDING',
  SIGNED: 'SIGNED',
  ONCHAIN: 'ONCHAIN',
  FULFILLED: 'FULFILLED',
  TERMINATED: 'TERMINATED',
  REVOKED: 'REVOKED',
  REJECTED: 'REJECTED'
});

const ALLOWED_STATUS_TRANSITIONS = Object.freeze({
  [CONTRACT_STATUS.DRAFT]: [
    CONTRACT_STATUS.PENDING,
    CONTRACT_STATUS.REVOKED
  ],
  [CONTRACT_STATUS.PENDING]: [
    CONTRACT_STATUS.SIGNED,
    CONTRACT_STATUS.TERMINATED,
    CONTRACT_STATUS.REVOKED,
    CONTRACT_STATUS.REJECTED
  ],
  [CONTRACT_STATUS.SIGNED]: [
    CONTRACT_STATUS.ONCHAIN,
    CONTRACT_STATUS.TERMINATED
  ],
  [CONTRACT_STATUS.ONCHAIN]: [
    CONTRACT_STATUS.FULFILLED,
    CONTRACT_STATUS.TERMINATED
  ],
  [CONTRACT_STATUS.FULFILLED]: [],
  [CONTRACT_STATUS.TERMINATED]: [],
  [CONTRACT_STATUS.REVOKED]: [],
  [CONTRACT_STATUS.REJECTED]: []
});

const TERMINAL_STATUSES = Object.freeze([
  CONTRACT_STATUS.FULFILLED,
  CONTRACT_STATUS.TERMINATED,
  CONTRACT_STATUS.REVOKED,
  CONTRACT_STATUS.REJECTED
]);

function isValidContractStatus(status) {
  return Object.values(CONTRACT_STATUS).includes(status);
}

function canTransitionStatus(fromStatus, toStatus) {
  if (!isValidContractStatus(fromStatus) || !isValidContractStatus(toStatus)) {
    return false;
  }

  return ALLOWED_STATUS_TRANSITIONS[fromStatus].includes(toStatus);
}

function assertStatusTransition(fromStatus, toStatus) {
  if (!canTransitionStatus(fromStatus, toStatus)) {
    const error = new Error(`非法合同状态流转：${fromStatus} -> ${toStatus}`);
    error.statusCode = 400;
    throw error;
  }
}

function isTerminalStatus(status) {
  return TERMINAL_STATUSES.includes(status);
}

module.exports = {
  CONTRACT_STATUS,
  ALLOWED_STATUS_TRANSITIONS,
  TERMINAL_STATUSES,
  isValidContractStatus,
  canTransitionStatus,
  assertStatusTransition,
  isTerminalStatus
};
