from flask import Blueprint, request, jsonify
from sqlalchemy import or_, and_
from app import db
from app.models import User, Friendship, FriendshipStatus, DirectMessage

social = Blueprint('social', __name__)


# 1. 搜索商户 (用于添加伙伴)
@social.route('/search', methods=['POST'])
def search_user():
    data = request.get_json()
    query = data.get('query')
    current_user_id = data.get('user_id')

    user = User.query.filter_by(public_id=query).first()
    if not user:
        return jsonify({"error": "未找到该商户ID"}), 404
    if user.id == current_user_id:
        return jsonify({"error": "不能添加自己"}), 400

    # 检查是否已经是好友
    relation = Friendship.query.filter(
        or_(
            and_(Friendship.requester_id == current_user_id, Friendship.receiver_id == user.id),
            and_(Friendship.requester_id == user.id, Friendship.receiver_id == current_user_id)
        )
    ).first()

    status = relation.status.value if relation else "none"

    return jsonify({
        "id": user.id,
        "username": user.username,
        "company_name": user.company_name or user.username,
        "public_id": user.public_id,
        "relation_status": status
    }), 200


# 2. 发送合作申请
@social.route('/request/add', methods=['POST'])
def send_request():
    data = request.get_json()
    # 检查是否重复
    exists = Friendship.query.filter_by(
        requester_id=data.get('requester_id'),
        receiver_id=data.get('receiver_id')
    ).first()

    if exists: return jsonify({"error": "已发送过申请"}), 400

    new_fs = Friendship(
        requester_id=data.get('requester_id'),
        receiver_id=data.get('receiver_id'),
        greeting=data.get('greeting'),
        status=FriendshipStatus.PENDING
    )
    db.session.add(new_fs)
    db.session.commit()
    return jsonify({"message": "申请已发送"}), 201


# 3. 获取联系人列表 (含最新消息)
@social.route('/contacts', methods=['POST'])
def get_contacts():
    user_id = request.get_json().get('user_id')

    # 获取已通过的好友
    friends_rel = Friendship.query.filter(
        (Friendship.status == FriendshipStatus.ACCEPTED) &
        ((Friendship.requester_id == user_id) | (Friendship.receiver_id == user_id))
    ).all()

    contact_list = []
    for rel in friends_rel:
        friend = rel.receiver if rel.requester_id == user_id else rel.requester
        # 找最后一条消息
        last_msg = DirectMessage.query.filter(
            or_(
                and_(DirectMessage.sender_id == user_id, DirectMessage.receiver_id == friend.id),
                and_(DirectMessage.sender_id == friend.id, DirectMessage.receiver_id == user_id)
            )
        ).order_by(DirectMessage.created_at.desc()).first()

        contact_list.append({
            "friend_id": friend.id,
            "name": friend.company_name or friend.username,
            "public_id": friend.public_id,
            "last_msg": last_msg.content[:20] if last_msg else "已建立连接",
            "last_time": last_msg.created_at.strftime('%H:%M') if last_msg else ""
        })

    # 获取待处理的申请
    pending_rel = Friendship.query.filter_by(receiver_id=user_id, status=FriendshipStatus.PENDING).all()
    new_requests = []
    for rel in pending_rel:
        new_requests.append({
            "request_id": rel.id,
            "requester_name": rel.requester.company_name or rel.requester.username,
            "greeting": rel.greeting
        })

    return jsonify({"contacts": contact_list, "new_requests": new_requests}), 200


# 4. 处理申请
@social.route('/request/handle', methods=['POST'])
def handle_request():
    data = request.get_json()
    rel = Friendship.query.get(data.get('request_id'))
    if data.get('action') == 'accept':
        rel.status = FriendshipStatus.ACCEPTED
        # 系统自动发一条消息打通会话
        db.session.add(
            DirectMessage(content="您好，我们已建立业务连接。", sender_id=rel.requester_id, receiver_id=rel.receiver_id))
    else:
        db.session.delete(rel)
    db.session.commit()
    return jsonify({"message": "操作成功"}), 200


# 5. 聊天：发送
@social.route('/chat/send', methods=['POST'])
def send_chat():
    data = request.get_json()
    db.session.add(DirectMessage(
        sender_id=data.get('sender_id'),
        receiver_id=data.get('receiver_id'),
        content=data.get('content')
    ))
    db.session.commit()
    return jsonify({"message": "sent"}), 201


# 6. 聊天：历史
@social.route('/chat/history', methods=['POST'])
def get_history():
    data = request.get_json()
    u1, u2 = data.get('user_id'), data.get('friend_id')
    msgs = DirectMessage.query.filter(
        or_(
            and_(DirectMessage.sender_id == u1, DirectMessage.receiver_id == u2),
            and_(DirectMessage.sender_id == u2, DirectMessage.receiver_id == u1)
        )
    ).order_by(DirectMessage.created_at).all()

    return jsonify([{
        "id": m.id,
        "content": m.content,
        "is_me": m.sender_id == u1
    } for m in msgs]), 200