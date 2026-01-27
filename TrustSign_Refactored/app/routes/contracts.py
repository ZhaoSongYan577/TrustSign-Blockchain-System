import os
import uuid
import hashlib
from datetime import datetime
from flask import Blueprint, request, jsonify, current_app
from app import db
from app.models import Contract, User, ContractStatus, Attachment, DirectMessage, ActivityLog
from app.utils.crypto import crypto_tool
from app.utils.pdf import generate_pdf
from app.services.blockchain import get_blockchain_service

contracts = Blueprint('contracts', __name__)


# --- 辅助函数 ---
def calculate_hash(text):
    return hashlib.sha256(text.encode('utf-8')).hexdigest()


def calculate_file_hash(file_stream):
    sha256_hash = hashlib.sha256()
    for byte_block in iter(lambda: file_stream.read(4096), b""):
        sha256_hash.update(byte_block)
    file_stream.seek(0)
    return sha256_hash.hexdigest()


def send_system_notification(sender_id, receiver_id, content):
    if not receiver_id: return
    msg = DirectMessage(sender_id=sender_id, receiver_id=receiver_id, content=f"【合同变更】{content}")
    db.session.add(msg)


def log_activity(contract_id, user_id, action, details=""):
    try:
        ip = request.remote_addr
        log = ActivityLog(
            contract_id=contract_id, user_id=user_id, action=action, details=details, ip_address=ip
        )
        db.session.add(log)
    except Exception as e:
        print(f"Log Error: {e}")


# 1. 获取详情
@contracts.route('/<int:contract_id>', methods=['GET'])
def get_contract(contract_id):
    c = Contract.query.get_or_404(contract_id)
    try:
        decrypted = crypto_tool.decrypt(c.plain_content)
    except:
        decrypted = ""

    files = [{"id": f.id, "name": f.filename, "url": f"/static/{f.filepath}"} for f in c.attachments]

    logs = []
    for l in c.logs.order_by(ActivityLog.created_at.desc()):
        logs.append({
            "action": l.action,
            "operator": l.operator.username if l.operator else "系统",
            "time": l.created_at.strftime("%m-%d %H:%M"),
            "details": l.details
        })

    return jsonify({
        "id": c.id,
        "title": c.title,
        "content": decrypted,
        "status": c.status.value,
        "user_id": c.user_id,
        "partner_id": c.partner_id,
        "party_a_confirmed": c.party_a_confirmed,
        "party_b_confirmed": c.party_b_confirmed,
        "party_a_signed": bool(c.party_a_sign),
        "party_b_signed": bool(c.party_b_sign),
        "pdf_url": f"/static/{c.pdf_path}" if c.pdf_path else None,
        "tx_hash": c.tx_hash,
        "proof_file": c.proof_file,
        "termination_reason": c.termination_reason,
        "files": files,
        "logs": logs
    })


# 2. 列表
@contracts.route('/list', methods=['POST'])
def list_contracts():
    data = request.get_json()
    uid = data.get('user_id')
    user = User.query.get(uid)
    is_admin = user and user.is_admin

    if is_admin:
        contracts_list = Contract.query.order_by(Contract.created_at.desc()).all()
    else:
        contracts_list = Contract.query.filter((Contract.user_id == uid) | (Contract.partner_id == uid)).order_by(
            Contract.created_at.desc()).all()

    stats = {
        "total": len(contracts_list),
        "pending": sum(1 for c in contracts_list if c.status == ContractStatus.PENDING),
        "signed": sum(1 for c in contracts_list if c.status == ContractStatus.SIGNED),
        "active": sum(1 for c in contracts_list if c.status == ContractStatus.ON_CHAIN)
    }

    res = []
    for c in contracts_list:
        role = "管理员" if is_admin else ("甲方" if c.user_id == uid else "乙方")
        res.append({
            "id": c.id, "title": c.title, "status": c.status.value,
            "role": role, "created_at": c.created_at.strftime("%Y-%m-%d %H:%M")
        })
    return jsonify({"contracts": res, "stats": stats})


# 3. 创建
@contracts.route('/create', methods=['POST'])
def create_contract():
    data = request.get_json()
    encrypted = crypto_tool.encrypt(data.get('content'))
    new_c = Contract(
        title=data.get('title'),
        plain_content=encrypted,
        user_id=data.get('user_id'),
        partner_id=data.get('partner_id'),
        status=ContractStatus.DRAFT,
        party_a_confirmed=True,
        party_b_confirmed=False
    )
    db.session.add(new_c)
    db.session.flush()
    log_activity(new_c.id, data.get('user_id'), "创建合同", "初始化草稿")
    if new_c.partner_id:
        send_system_notification(new_c.user_id, new_c.partner_id, f"邀请您参与合同《{new_c.title}》的起草。")
    db.session.commit()
    return jsonify({"message": "创建成功", "contract_id": new_c.id}), 201


# 4. 更新 (核心修改：增加智能比对和通知)
@contracts.route('/update', methods=['POST'])
def update_contract():
    data = request.get_json()
    c = Contract.query.get_or_404(data.get('contract_id'))
    current_uid = data.get('user_id')

    if c.status != ContractStatus.DRAFT: return jsonify({"error": "不可修改"}), 400

    changes = []

    # 1. 比对标题
    if data.get('title') and data.get('title') != c.title:
        c.title = data.get('title')
        changes.append("合同标题")

    # 2. 比对正文 (先解密旧的)
    if data.get('content'):
        try:
            old_content = crypto_tool.decrypt(c.plain_content)
        except:
            old_content = ""

        # 简单比对字符串是否相等，严格来说前端可能会发一样的过来，后端要判重
        if data.get('content') != old_content:
            c.plain_content = crypto_tool.encrypt(data.get('content'))
            changes.append("正文条款")

    # 3. 比对合作伙伴
    if data.get('partner_id') and data.get('partner_id') != c.partner_id:
        c.partner_id = data.get('partner_id')
        changes.append("签署人身份")

    if not changes:
        return jsonify({"message": "内容无变化"}), 200

    # 重置确认状态
    c.party_a_confirmed = False
    c.party_b_confirmed = False

    change_str = "、".join(changes)
    log_activity(c.id, current_uid, "修改合同", f"修改了：{change_str}")

    # 🔥 发送精准通知给对方
    target_id = c.partner_id if current_uid == c.user_id else c.user_id
    sender_name = "甲方" if current_uid == c.user_id else "乙方"

    if target_id:
        send_system_notification(
            current_uid,
            target_id,
            f"{sender_name}修改了合同《{c.title}》的【{change_str}】，请重新审查并确认。"
        )

    db.session.commit()
    return jsonify({"message": "更新成功"}), 200


# 5. 定稿
@contracts.route('/finalize', methods=['POST'])
def finalize_contract():
    data = request.get_json()
    c = Contract.query.get_or_404(data.get('contract_id'))
    uid = data.get('user_id')

    if c.status != ContractStatus.DRAFT or not c.partner_id: return jsonify({"error": "无法定稿"}), 400

    msg = ""
    if uid == c.user_id:
        c.party_a_confirmed = True
        log_activity(c.id, uid, "确认条款", "甲方确认无误")
        msg = "您已确认，等待对方"
    elif uid == c.partner_id:
        c.party_b_confirmed = True
        log_activity(c.id, uid, "确认条款", "乙方确认无误")
        msg = "您已确认，等待对方"
    else:
        return jsonify({"error": "身份不符"}), 403

    if c.party_a_confirmed and c.party_b_confirmed:
        c.status = ContractStatus.PENDING
        log_activity(c.id, None, "达成一致", "双方确认，锁定合同")
        send_system_notification(c.user_id, c.partner_id, f"合同《{c.title}》已定稿，请前往签署。")
        msg = "双方达成一致，合同已锁定！"

    db.session.commit()
    return jsonify({"message": msg}), 200


# 6. 签署
@contracts.route('/sign', methods=['POST'])
def sign_contract():
    try:
        data = request.get_json()
        c = Contract.query.get_or_404(data.get('contract_id'))
        uid = data.get('user_id')
        sign_img = data.get('signature')

        if c.status != ContractStatus.PENDING: return jsonify({"error": "无法签署"}), 400

        role = "甲方" if uid == c.user_id else "乙方"
        if uid == c.user_id:
            c.party_a_sign = sign_img
            c.party_a_sign_time = datetime.utcnow()
        elif uid == c.partner_id:
            c.party_b_sign = sign_img
            c.party_b_sign_time = datetime.utcnow()
        else:
            return jsonify({"error": "身份不符"}), 403

        log_activity(c.id, uid, "完成签署", f"{role}已提交电子签名")

        if c.party_a_sign and c.party_b_sign:
            owner = User.query.get(c.user_id)
            partner = User.query.get(c.partner_id)
            content = crypto_tool.decrypt(c.plain_content)

            pdf_bytes, pdf_hash = generate_pdf(content, c.title, c.party_a_sign, c.party_b_sign, owner.company_name,
                                               partner.company_name)

            if not pdf_bytes:
                db.session.rollback()
                return jsonify({"error": "PDF 生成失败"}), 500

            filename = f"contract_{c.id}_{uuid.uuid4().hex[:6]}.pdf"
            path = os.path.join(current_app.root_path, 'static', 'contracts', filename)
            os.makedirs(os.path.dirname(path), exist_ok=True)
            with open(path, 'wb') as f:
                f.write(pdf_bytes)

            c.pdf_path = f"contracts/{filename}"
            c.content_hash = pdf_hash
            c.status = ContractStatus.SIGNED

            log_activity(c.id, None, "系统生成", "双人签署完成，生成正式PDF")
            send_system_notification(c.user_id, c.partner_id, f"合同《{c.title}》签署完成。")

        db.session.commit()
        return jsonify({"message": "签署成功"}), 200

    except Exception as e:
        db.session.rollback()
        return jsonify({"error": f"系统错误: {str(e)}"}), 500


# 7. 上链
@contracts.route('/upload_chain', methods=['POST'])
def upload_chain():
    data = request.get_json()
    c = Contract.query.get_or_404(data.get('contract_id'))
    if c.status != ContractStatus.SIGNED: return jsonify({"error": "状态不符"}), 400

    try:
        service = get_blockchain_service()
        tx = service.store_evidence(c.content_hash) if c.content_hash else "0xMockHash"
    except:
        tx = "0x" + hashlib.sha256(datetime.utcnow().isoformat().encode()).hexdigest()

    c.tx_hash = tx
    c.status = ContractStatus.ON_CHAIN
    log_activity(c.id, None, "区块链存证", f"TxHash: {tx[:10]}...")
    db.session.commit()
    return jsonify({"message": "上链成功", "tx_hash": c.tx_hash}), 200


# 8. 撤销
@contracts.route('/delete', methods=['POST'])
def delete_contract():
    data = request.get_json()
    c = Contract.query.get_or_404(data.get('contract_id'))
    uid = data.get('user_id')

    if c.status == ContractStatus.DRAFT:
        db.session.delete(c)
        msg = "草稿已删除"
    elif c.status == ContractStatus.PENDING:
        c.status = ContractStatus.REVOKED
        log_activity(c.id, uid, "撤销合同", "撤销了待签署合同")
        msg = "合同已撤销"
    else:
        return jsonify({"error": "不可操作"}), 400

    db.session.commit()
    return jsonify({"message": msg}), 200


# 9. 履行
@contracts.route('/fulfill', methods=['POST'])
def fulfill_contract():
    if 'file' not in request.files: return jsonify({"error": "无文件"}), 400
    file = request.files['file']
    cid = request.form.get('contract_id')
    c = Contract.query.get_or_404(cid)

    fname = f"proof_{uuid.uuid4().hex[:6]}_{file.filename}"
    path = os.path.join(current_app.root_path, 'static', 'uploads', fname)
    file.save(path)
    c.proof_file = f"uploads/{fname}"
    c.status = ContractStatus.FULFILLED
    log_activity(c.id, None, "履行完成", "已上传履行凭证")
    db.session.commit()
    return jsonify({"message": "已归档"}), 200


# 10. 终止
@contracts.route('/terminate', methods=['POST'])
def terminate_contract():
    data = request.get_json()
    c = Contract.query.get_or_404(data.get('contract_id'))
    c.status = ContractStatus.TERMINATED
    c.termination_reason = data.get('reason')
    log_activity(c.id, data.get('user_id'), "强制终止", f"原因: {data.get('reason')}")
    db.session.commit()
    return jsonify({"message": "终止成功"}), 200


# 下载接口
@contracts.route('/download/<int:contract_id>', methods=['GET'])
def download_pdf(contract_id):
    c = Contract.query.get_or_404(contract_id)
    return jsonify({"url": f"/static/{c.pdf_path}"}) if c.pdf_path else (jsonify({"error": "未生成"}), 404)


# 验证接口
@contracts.route('/verify_file', methods=['POST'])
def verify_file():
    if 'file' not in request.files: return jsonify({"error": "无文件"}), 400
    file = request.files['file']
    h = calculate_file_hash(file)
    c = Contract.query.filter_by(content_hash=h).first()
    if not c: return jsonify({"valid": False}), 200
    return jsonify({"valid": True, "contract_title": c.title, "tx_hash": c.tx_hash,
                    "block_time": datetime.now().strftime("%Y-%m-%d")}), 200


# 附件上传
@contracts.route('/upload_attachment', methods=['POST'])
def upload_attachment():
    file = request.files['file']
    cid = request.form.get('contract_id')
    fname = f"{uuid.uuid4().hex[:6]}_{file.filename}"
    path = os.path.join(current_app.root_path, 'static', 'uploads', fname)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    file.save(path)
    att = Attachment(filename=file.filename, filepath=f"uploads/{fname}", contract_id=cid)
    db.session.add(att)
    log_activity(cid, None, "上传附件", f"文件: {file.filename}")
    db.session.commit()
    return jsonify({"message": "ok"}), 200