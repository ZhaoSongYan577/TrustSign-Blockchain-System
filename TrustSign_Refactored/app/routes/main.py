from flask import Blueprint, jsonify
from app.services.blockchain import get_blockchain_service

main = Blueprint('main', __name__)


@main.route('/')
def index():
    return jsonify({
        "status": "online",
        "message": "TrustSign API is running correctly."
    })


@main.route('/blockchain/status')
def blockchain_status():
    """
    API: 获取当前区块链连接状态和账号列表
    前端页面加载时，会调用这个接口来填充“选择账号”的下拉框
    """
    service = get_blockchain_service()

    is_connected = service.get_connection_status()
    accounts = service.get_accounts()

    return jsonify({
        "ganache_connected": is_connected,
        "accounts": accounts
    })