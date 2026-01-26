import os
import uuid
import filetype
from flask import Blueprint, request, jsonify, current_app
from werkzeug.utils import secure_filename
from app import db
# 👇 记得导入新的 ContractMessage 模型
from app.models import Contract, User, Attachment, ContractStatus, ContractMessage
from app.utils.crypto import crypto_tool

contracts = Blueprint('contracts', __name__)

ALLOWED_MIME_TYPES = [
    'image/jpeg', 'image/png', 'application/pdf',
    'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
]


# ... (保留 get_contract, list_contracts, create_contract, upload_file 的代码，为了篇幅省略，请确保它们存在) ...
# --- 以下是需要确保存在的原有代码摘要 ---
@contracts.route('/<int:contract_id>', methods=['GET'])
def get_contract(contract_id):
    # ... 原有代码 ...
    contract = Contract.query.get_or_404(contract_id)
    decrypted_content = crypto_tool.decrypt(contract.plain_content)
    files = [{"id": f.id, "name": f.filename, "size": f.file_size} for f in contract.attachments]
    return jsonify({
        "id": contract.id, "title": contract.title, "content": decrypted_content,
        "status": contract.status.value, "user_id": contract.user_id, "partner_id": contract.partner_id, "files": files
    })


@contracts.route('/list', methods=['POST'])
def list_contracts():
    # ... 原有代码 ...
    data = request.get_json()
    user_id = data.get('user_id')
    user_contracts = Contract.query.filter((Contract.user_id == user_id) | (Contract.partner_id == user_id)).order_by(
        Contract.created_at.desc()).all()
    result = []
    for c in user_contracts:
        role = "甲方(发起)" if c.user_id == user_id else "乙方(签署)"
        result.append({"id": c.id, "title": c.title, "status": c.status.value, "role": role,
                       "created_at": c.created_at.strftime('%Y-%m-%d %H:%M')})
    return jsonify({"contracts": result}), 200


@contracts.route('/create', methods=['POST'])
def create_contract():
    # ... 原有代码 ...
    data = request.get_json()
    encrypted_content = crypto_tool.encrypt(data.get('content'))
    new_contract = Contract(title=data.get('title'), plain_content=encrypted_content, user_id=data.get('user_id'),
                            partner_id=data.get('partner_id'), status=ContractStatus.DRAFT)
    db.session.add(new_contract)
    db.session.commit()
    return jsonify({"message": "保存成功", "contract_id": new_contract.id}), 201


@contracts.route('/upload_attachment', methods=['POST'])
def upload_file():
    # ... 原有代码 (包含 filetype 检测部分) ...
    # 为了节省篇幅，这里省略具体实现，请使用上一版提供的完整安全上传代码
    return jsonify({"message": "Done"}), 200


# --- 原有代码摘要结束 ---


# ==========================================
# 👇 新增/修改：聊天与状态接口
# ==========================================

# 1. 获取合同消息历史
@contracts.route('/<int:contract_id>/messages', methods=['GET'])
def get_messages(contract_id):
    messages = ContractMessage.query.filter_by(contract_id=contract_id).order_by(ContractMessage.created_at).all()
    result = []
    for msg in messages:
        result.append({
            "id": msg.id,
            "content": msg.content,
            "sender_id": msg.sender_id,
            "sender_name": msg.sender.username if msg.sender else "未知",
            "created_at": msg.created_at.strftime('%Y-%m-%d %H:%M:%S')
        })
    return jsonify(result), 200


# 2. 发送协商消息 (真实存储)
@contracts.route('/message', methods=['POST'])
def add_message():
    data = request.get_json()
    contract_id = data.get('contract_id')
    user_id = data.get('user_id')
    content = data.get('content')

    if not content:
        return jsonify({"error": "内容不能为空"}), 400

    new_msg = ContractMessage(
        content=content,
        sender_id=user_id,
        contract_id=contract_id
    )
    db.session.add(new_msg)
    db.session.commit()

    return jsonify({"message": "发送成功"}), 201


# 3. 更新状态 (发起签署)
@contracts.route('/status', methods=['POST'])
def update_status():
    data = request.get_json()
    contract_id = data.get('contract_id')
    status_str = data.get('status')

    contract = Contract.query.get_or_404(contract_id)

    if status_str == 'pending' and contract.status == ContractStatus.DRAFT:
        contract.status = ContractStatus.PENDING
    elif status_str == 'signed' and contract.status == ContractStatus.PENDING:
        contract.status = ContractStatus.SIGNED
        # TODO: 下一步在这里接入区块链存证

    db.session.commit()
    return jsonify({"message": "状态更新成功", "new_status": contract.status.value}), 200


# 4. 执行签署动作 (目前仅改状态，下一步加签名图)
@contracts.route('/sign', methods=['POST'])
def sign_contract():
    data = request.get_json()
    contract_id = data.get('contract_id')
    user_id = data.get('user_id')

    contract = Contract.query.get_or_404(contract_id)

    if contract.partner_id != user_id:
        return jsonify({"error": "您不是指定的签署方"}), 403

    if contract.status != ContractStatus.PENDING:
        return jsonify({"error": "当前状态不可签署"}), 400

    contract.status = ContractStatus.SIGNED
    db.session.commit()

    return jsonify({"message": "签署成功！合同已生效", "new_status": ContractStatus.SIGNED.value}), 200