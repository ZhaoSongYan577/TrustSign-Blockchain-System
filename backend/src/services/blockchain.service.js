/**
 * TrustSign 区块链存证服务
 *
 * 本模块负责把合同摘要 latestHash 真实写入本地 Ganache 链上。
 * 当前实现方式：
 * 1. 连接本地 JSON-RPC 节点 http://127.0.0.1:7545
 * 2. 读取一个可用的 Ganache 账户作为发送方
 * 3. 发送一笔携带合约摘要 HEX 数据的空交易
 * 4. 等待链上确认并返回真实的 txHash、区块号、区块时间等信息
 *
 * 说明：
 * - 这种“携带 data 的空交易”足以满足毕业设计中的链上存证场景
 * - 不需要额外部署复杂智能合约，也能获得真实交易哈希与区块信息
 */

const { ethers } = require('ethers');

function createBlockchainError(message, statusCode = 500) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function getGanacheRpcUrl() {
  return process.env.GANACHE_RPC_URL || 'http://127.0.0.1:7545';
}

function getGanacheChainId() {
  const chainId = Number(process.env.GANACHE_CHAIN_ID || 1337);
  return Number.isNaN(chainId) ? 1337 : chainId;
}

function createProvider() {
  return new ethers.JsonRpcProvider(getGanacheRpcUrl(), getGanacheChainId());
}

function normalizeHashToHex(hashValue) {
  if (!hashValue || !String(hashValue).trim()) {
    throw createBlockchainError('链上存证需要有效的合同哈希值。', 400);
  }

  const normalizedHash = String(hashValue).trim().toLowerCase().replace(/^0x/, '');

  if (!/^[0-9a-f]{64}$/.test(normalizedHash)) {
    throw createBlockchainError('当前合同哈希不是合法的 SHA-256 十六进制摘要。', 400);
  }

  return `0x${normalizedHash}`;
}

async function resolveFromAddress(provider) {
  const envAccount = process.env.GANACHE_DEFAULT_ACCOUNT
    ? String(process.env.GANACHE_DEFAULT_ACCOUNT).trim()
    : '';

  if (envAccount) {
    return envAccount;
  }

  const accounts = await provider.send('eth_accounts', []);

  if (!Array.isArray(accounts) || accounts.length === 0) {
    throw createBlockchainError('Ganache 节点未返回可用账户，无法发送链上存证交易。');
  }

  return accounts[0];
}

/**
 * 将合同哈希真实写入 Ganache 链上。
 *
 * 返回值包含：
 * - txHash：真实交易哈希
 * - blockNumber / blockHash / blockTime：真实区块信息
 * - from / to：交易地址
 * - anchoredHash：真正被写入 data 字段的合同哈希
 */
async function anchorHashOnChain(hashValue) {
  const provider = createProvider();
  const dataHex = normalizeHashToHex(hashValue);
  const fromAddress = await resolveFromAddress(provider);
  const network = await provider.getNetwork();

  const transactionHash = await provider.send('eth_sendTransaction', [
    {
      from: fromAddress,
      to: fromAddress,
      value: '0x0',
      data: dataHex
    }
  ]);

  const receipt = await provider.waitForTransaction(transactionHash);

  if (!receipt) {
    throw createBlockchainError('链上交易已发送，但未能取得交易回执。');
  }

  const block = await provider.getBlock(receipt.blockNumber);

  return {
    anchorPlatform: 'Ganache',
    txHash: transactionHash,
    from: receipt.from,
    to: receipt.to,
    chainId: String(network.chainId),
    blockNumber: receipt.blockNumber,
    blockHash: receipt.blockHash,
    blockTime: block ? new Date(Number(block.timestamp) * 1000).toISOString() : null,
    gasUsed: receipt.gasUsed ? receipt.gasUsed.toString() : null,
    anchoredHash: dataHex,
    anchoredAt: new Date().toISOString(),
    rpcUrl: getGanacheRpcUrl()
  };
}

module.exports = {
  anchorHashOnChain
};
