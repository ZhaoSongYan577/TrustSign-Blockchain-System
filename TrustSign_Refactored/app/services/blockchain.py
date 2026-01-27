from web3 import Web3
from flask import current_app
from app.models import User


class BlockchainService:
    def __init__(self):
        self.rpc_url = current_app.config['GANACHE_URL']
        self.w3 = Web3(Web3.HTTPProvider(self.rpc_url))
        # 默认使用 Ganache 的第一个账号作为“系统矿工费支付方” (在真实系统中应由用户自己支付)
        # 为了演示流畅，我们这里偷个懒，统一由系统主账号代付 Gas
        if self.w3.is_connected():
            self.system_account = self.w3.eth.accounts[0]
        else:
            self.system_account = None

    def get_connection_status(self):
        return self.w3.is_connected()

    def get_accounts(self):
        """获取所有账号余额"""
        if not self.w3.is_connected(): return []
        data = []
        for acc in self.w3.eth.accounts:
            bal = self.w3.from_wei(self.w3.eth.get_balance(acc), 'ether')
            data.append({"address": acc, "balance": float(bal)})
        return data

    def get_next_free_account(self):
        """分配新钱包地址"""
        if not self.w3.is_connected(): return None
        used = [u.wallet_address for u in User.query.all()]
        for acc in self.w3.eth.accounts:
            if acc not in used: return acc
        return None

    def store_evidence(self, contract_hash):
        """
        🔥 核心：将合同哈希上链
        原理：发起一笔 0 ETH 的交易，将 hash 写入 input data
        """
        if not self.w3.is_connected():
            raise Exception("区块链未连接")

        # 1. 准备交易数据 (将哈希转为 Hex 存入 Data 字段)
        tx_data = self.w3.to_hex(text=contract_hash)

        # 2. 构建交易
        transaction = {
            'from': self.system_account,
            'to': self.system_account,  # 转给自己，只为存数据
            'value': 0,
            'data': tx_data,
            'gas': 200000,
            'gasPrice': self.w3.to_wei('20', 'gwei'),
            'nonce': self.w3.eth.get_transaction_count(self.system_account)
        }

        # 3. 发送交易 (Ganache 默认解锁，不需要私钥签名)
        tx_hash = self.w3.eth.send_transaction(transaction)

        # 4. 等待交易确认 (挖矿)
        receipt = self.w3.eth.wait_for_transaction_receipt(tx_hash)

        return receipt.transactionHash.hex()

    def verify_evidence(self, tx_hash, target_hash):
        """
        🔍 核心：链上验真
        读取交易里的 Input Data，和用户上传的文件的哈希对比
        """
        if not self.w3.is_connected(): return False, "区块链离线"

        try:
            # 获取交易详情
            tx = self.w3.eth.get_transaction(tx_hash)
            # 解析 Input Data (移除 0x 前缀并转回字符串)
            input_data = tx['input']

            # Web3.py 返回的 input 可能是 HexBytes 或 字符串
            if hasattr(input_data, 'hex'):
                input_data = input_data.hex()

            # 解析存储的哈希
            stored_hash = bytes.fromhex(input_data[2:]).decode('utf-8')

            if stored_hash == target_hash:
                return True, "✅ 验证通过：链上数据与文件指纹完全一致"
            else:
                return False, f"❌ 验证失败：链上指纹 ({stored_hash[:10]}...) 与文件 ({target_hash[:10]}...) 不符"
        except Exception as e:
            return False, f"查询出错: {str(e)}"


def get_blockchain_service():
    return BlockchainService()