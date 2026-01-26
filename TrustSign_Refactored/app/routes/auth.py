import uuid
from flask import Blueprint, request, jsonify
from app import db
from app.models import User
from app.services.blockchain import get_blockchain_service

auth = Blueprint('auth', __name__)


# 辅助函数：生成短ID
def generate_public_id():
    # 生成类似 TS-1A2B3C 的ID
    return f"TS-{uuid.uuid4().hex[:8].upper()}"


@auth.route('/register', methods=['POST'])
def register():
    data = request.get_json()
    username = data.get('username')
    password = data.get('password')

    if not username or not password:
        return jsonify({"error": "账号和密码不能为空"}), 400

    if User.query.filter_by(username=username).first():
        return jsonify({"error": "该用户名已被注册"}), 400

    service = get_blockchain_service()
    free_address = service.get_next_free_account()

    if not free_address:
        return jsonify({"error": "系统名额已满"}), 500

    # ✨ 自动生成商户号
    pid = generate_public_id()

    new_user = User(
        username=username,
        password=password,
        wallet_address=free_address,
        public_id=pid,
        company_name=f"{username}的企业"  # 默认企业名
    )
    db.session.add(new_user)
    db.session.commit()

    return jsonify({
        "message": "注册成功",
        "username": username,
        "public_id": pid,  # 返回这个ID给前端
        "bound_wallet": free_address
    }), 201


@auth.route('/login', methods=['POST'])
def login():
    data = request.get_json()
    username = data.get('username')
    password = data.get('password')

    user = User.query.filter_by(username=username).first()

    if user and user.password == password:
        return jsonify({
            "message": "登录成功",
            "user_id": user.id,
            "username": user.username,
            "public_id": user.public_id,  # 登录时返回商户号
            "company_name": user.company_name,
            "wallet_address": user.wallet_address
        }), 200
    else:
        return jsonify({"error": "用户名或密码错误"}), 401


# 🔍 精确搜索用户 (改为搜 public_id)
@auth.route('/search_user', methods=['POST'])
def search_user():
    data = request.get_json()
    query = data.get('query')

    if not query:
        return jsonify({"error": "请输入对方商户号"}), 400

    # 仅允许通过 public_id 或 钱包地址 搜索
    user = User.query.filter(
        (User.public_id == query) | (User.wallet_address == query)
    ).first()

    if user:
        return jsonify({
            "id": user.id,
            "username": user.username,
            "public_id": user.public_id,
            "company_name": user.company_name,
            "wallet": user.wallet_address,
            "is_found": True
        }), 200
    else:
        return jsonify({"error": "未找到该商户", "is_found": False}), 404


# 🟢 新增：更新个人信息接口
@auth.route('/update_profile', methods=['POST'])
def update_profile():
    data = request.get_json()
    user_id = data.get('user_id')
    company_name = data.get('company_name')

    user = User.query.get(user_id)
    if not user:
        return jsonify({"error": "用户不存在"}), 404

    user.company_name = company_name
    db.session.commit()

    return jsonify({"message": "信息更新成功", "company_name": company_name}), 200