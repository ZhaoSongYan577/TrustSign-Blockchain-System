from web3 import Web3
from flask import current_app
from app.models import User  # 导入用户模型用于查重


class BlockchainService:
    def __init__(self):
        self.rpc_url = current_app.config['GANACHE_URL']
        self.w3 = Web3(Web3.HTTPProvider(self.rpc_url))

    def get_connection_status(self):
        return self.w3.is_connected()

    def get_accounts(self):
        if not self.w3.is_connected():
            return []

        accounts_data = []
        try:
            accounts = self.w3.eth.accounts
            for acc in accounts:
                balance_wei = self.w3.eth.get_balance(acc)
                balance_eth = self.w3.from_wei(balance_wei, 'ether')
                accounts_data.append({"address": acc, "balance": float(balance_eth)})
            return accounts_data
        except Exception as e:
            print(f"Blockchain Error: {e}")
            return []

    def get_next_free_account(self):
        """
        核心逻辑：遍历 Ganache 的 10 个账号，
        看看哪个账号还没有在 MySQL 的 User 表里出现过。
        """
        if not self.w3.is_connected():
            return None

        all_accounts = self.w3.eth.accounts

        # 查询数据库中已经被占用的地址
        # 注意：这里我们取出了所有用户的 wallet_address
        used_addresses = [u.wallet_address for u in User.query.all()]

        for acc in all_accounts:
            if acc not in used_addresses:
                return acc  # 找到第一个空闲的，直接返回

        return None  # 如果10个都用光了


def get_blockchain_service():
    return BlockchainService()