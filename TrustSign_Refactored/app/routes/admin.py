from flask import Blueprint, jsonify, request
from app.models import User, Contract, ContractStatus
from app import db

admin = Blueprint('admin', __name__)


# 🛡️ 权限检查装饰器 (简易版)
def check_admin(user_id):
    user = User.query.get(user_id)
    return user and user.is_admin


@admin.route('/stats', methods=['POST'])
def get_stats():
    """获取全站数据统计"""
    uid = request.get_json().get('user_id')
    if not check_admin(uid):
        return jsonify({"error": "权限不足"}), 403

    total_users = User.query.count()
    total_contracts = Contract.query.count()

    # 统计各状态数量
    status_counts = {
        "signed": Contract.query.filter_by(status=ContractStatus.SIGNED).count(),
        "on_chain": Contract.query.filter_by(status=ContractStatus.ON_CHAIN).count(),
        "pending": Contract.query.filter_by(status=ContractStatus.PENDING).count(),
        "terminated": Contract.query.filter_by(status=ContractStatus.TERMINATED).count(),
    }

    return jsonify({
        "total_users": total_users,
        "total_contracts": total_contracts,
        "status_dist": status_counts
    }), 200


@admin.route('/users', methods=['POST'])
def get_all_users():
    """获取所有用户列表"""
    uid = request.get_json().get('user_id')
    if not check_admin(uid): return jsonify({"error": "权限不足"}), 403

    users = User.query.all()
    res = []
    for u in users:
        contract_count = u.contracts_created.count() + u.contracts_received.count()
        res.append({
            "id": u.id,
            "username": u.username,
            "company_name": u.company_name,
            "public_id": u.public_id,
            "contract_count": contract_count,
            "is_admin": u.is_admin
        })
    return jsonify(res), 200


@admin.route('/contracts', methods=['POST'])
def get_all_contracts():
    """获取所有合同 (审计用)"""
    uid = request.get_json().get('user_id')
    if not check_admin(uid): return jsonify({"error": "权限不足"}), 403

    # 分页获取，这里简单起见取最近50条
    contracts = Contract.query.order_by(Contract.created_at.desc()).limit(50).all()
    res = []
    for c in contracts:
        res.append({
            "id": c.id,
            "title": c.title,
            "owner": c.owner.username,
            "partner": c.partner.username if c.partner else "未指定",
            "status": c.status.value,
            "created_at": c.created_at.strftime('%Y-%m-%d')
        })
    return jsonify(res), 200


# 强制设为管理员 (方便测试用)
@admin.route('/promote', methods=['POST'])
def promote_user():
    data = request.get_json()
    secret = data.get('secret_key')  # 简单的后门密码
    if secret != 'admin123':
        return jsonify({"error": "密钥错误"}), 403

    username = data.get('username')
    u = User.query.filter_by(username=username).first()
    if u:
        u.is_admin = True
        db.session.commit()
        return jsonify({"message": f"用户 {username} 已升级为管理员"}), 200
    return jsonify({"error": "用户不存在"}), 404