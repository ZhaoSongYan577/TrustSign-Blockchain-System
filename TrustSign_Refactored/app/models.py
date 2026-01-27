import uuid
from datetime import datetime
import enum
from . import db


# --- 状态枚举 ---
class ContractStatus(enum.Enum):
    DRAFT = "draft"
    PENDING = "pending"
    SIGNED = "signed"
    ON_CHAIN = "on_chain"
    FULFILLED = "fulfilled"
    TERMINATED = "terminated"
    REVOKED = "revoked"


# --- 用户模型 ---
class User(db.Model):
    __tablename__ = 'users'
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(64), unique=True, index=True, nullable=False)
    public_id = db.Column(db.String(32), unique=True, nullable=False)
    password = db.Column(db.String(128), nullable=False)
    wallet_address = db.Column(db.String(42), unique=True, nullable=False)
    company_name = db.Column(db.String(128))
    is_admin = db.Column(db.Boolean, default=False)

    contracts_created = db.relationship('Contract', backref='owner', foreign_keys='Contract.user_id', lazy='dynamic')
    contracts_received = db.relationship('Contract', backref='partner', foreign_keys='Contract.partner_id',
                                         lazy='dynamic')


# --- 社交好友关系 ---
class Friendship(db.Model):
    __tablename__ = 'friendships'
    id = db.Column(db.Integer, primary_key=True)
    requester_id = db.Column(db.Integer, db.ForeignKey('users.id'))
    receiver_id = db.Column(db.Integer, db.ForeignKey('users.id'))
    status = db.Column(db.String(20), default='pending')
    greeting = db.Column(db.String(256))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    requester = db.relationship('User', foreign_keys=[requester_id])
    receiver = db.relationship('User', foreign_keys=[receiver_id])


# --- 私信/通知 (已修复) ---
class DirectMessage(db.Model):
    __tablename__ = 'direct_messages'
    id = db.Column(db.Integer, primary_key=True)
    content = db.Column(db.Text, nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    # 🔥 之前报错是因为少写了下面这行 receiver_id
    sender_id = db.Column(db.Integer, db.ForeignKey('users.id'))
    receiver_id = db.Column(db.Integer, db.ForeignKey('users.id'))

    sender = db.relationship('User', foreign_keys=[sender_id])
    receiver = db.relationship('User', foreign_keys=[receiver_id])


# --- 合同模型 ---
class Contract(db.Model):
    __tablename__ = 'contracts'
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(128), nullable=False)
    plain_content = db.Column(db.Text, nullable=False)
    content_hash = db.Column(db.String(64))

    # 双向确认状态
    party_a_confirmed = db.Column(db.Boolean, default=False)
    party_b_confirmed = db.Column(db.Boolean, default=False)

    # 签名数据
    party_a_sign = db.Column(db.Text)
    party_a_sign_time = db.Column(db.DateTime)
    party_b_sign = db.Column(db.Text)
    party_b_sign_time = db.Column(db.DateTime)

    pdf_path = db.Column(db.String(256))
    tx_hash = db.Column(db.String(66))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    status = db.Column(db.Enum(ContractStatus), default=ContractStatus.DRAFT)

    user_id = db.Column(db.Integer, db.ForeignKey('users.id'))
    partner_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=True)

    proof_file = db.Column(db.String(256))
    termination_reason = db.Column(db.Text)

    attachments = db.relationship('Attachment', backref='contract', lazy='dynamic')
    messages = db.relationship('ContractMessage', backref='contract', lazy='dynamic')
    logs = db.relationship('ActivityLog', backref='contract', lazy='dynamic')


# --- 附件 ---
class Attachment(db.Model):
    __tablename__ = 'attachments'
    id = db.Column(db.Integer, primary_key=True)
    filename = db.Column(db.String(256), nullable=False)
    filepath = db.Column(db.String(256), nullable=False)
    file_size = db.Column(db.Integer)
    upload_time = db.Column(db.DateTime, default=datetime.utcnow)
    contract_id = db.Column(db.Integer, db.ForeignKey('contracts.id'))


# --- 合同留言 ---
class ContractMessage(db.Model):
    __tablename__ = 'contract_messages'
    id = db.Column(db.Integer, primary_key=True)
    content = db.Column(db.Text, nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    sender_id = db.Column(db.Integer, db.ForeignKey('users.id'))
    sender = db.relationship('User')
    contract_id = db.Column(db.Integer, db.ForeignKey('contracts.id'))


# --- 审计日志 ---
class ActivityLog(db.Model):
    __tablename__ = 'activity_logs'
    id = db.Column(db.Integer, primary_key=True)
    contract_id = db.Column(db.Integer, db.ForeignKey('contracts.id'))
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'))
    action = db.Column(db.String(64))
    details = db.Column(db.String(256))
    ip_address = db.Column(db.String(64))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    operator = db.relationship('User')