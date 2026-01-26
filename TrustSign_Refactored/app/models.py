import uuid
from datetime import datetime
import enum
from . import db


class ContractStatus(enum.Enum):
    DRAFT = "draft"
    PENDING = "pending"
    SIGNED = "signed"
    ON_CHAIN = "on_chain"


class FriendshipStatus(enum.Enum):
    PENDING = "pending"
    ACCEPTED = "accepted"
    REJECTED = "rejected"


class User(db.Model):
    __tablename__ = 'users'
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(64), unique=True, index=True, nullable=False)
    public_id = db.Column(db.String(32), unique=True, nullable=False)
    password = db.Column(db.String(128), nullable=False)
    wallet_address = db.Column(db.String(42), unique=True, nullable=False)
    company_name = db.Column(db.String(128))

    contracts_created = db.relationship('Contract', backref='owner', foreign_keys='Contract.user_id', lazy='dynamic')
    contracts_received = db.relationship('Contract', backref='partner', foreign_keys='Contract.partner_id',
                                         lazy='dynamic')


# 👇 新增：商业伙伴关系表
class Friendship(db.Model):
    __tablename__ = 'friendships'
    id = db.Column(db.Integer, primary_key=True)
    requester_id = db.Column(db.Integer, db.ForeignKey('users.id'))
    receiver_id = db.Column(db.Integer, db.ForeignKey('users.id'))
    status = db.Column(db.Enum(FriendshipStatus), default=FriendshipStatus.PENDING)
    greeting = db.Column(db.String(256))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    requester = db.relationship('User', foreign_keys=[requester_id])
    receiver = db.relationship('User', foreign_keys=[receiver_id])


# 👇 新增：协同聊天记录表
class DirectMessage(db.Model):
    __tablename__ = 'direct_messages'
    id = db.Column(db.Integer, primary_key=True)
    content = db.Column(db.Text, nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    sender_id = db.Column(db.Integer, db.ForeignKey('users.id'))
    receiver_id = db.Column(db.Integer, db.ForeignKey('users.id'))


class Contract(db.Model):
    __tablename__ = 'contracts'
    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(128), nullable=False)
    plain_content = db.Column(db.Text, nullable=False)
    content_hash = db.Column(db.String(64))
    signature = db.Column(db.Text)
    tx_hash = db.Column(db.String(66))
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    status = db.Column(db.Enum(ContractStatus), default=ContractStatus.DRAFT)
    user_id = db.Column(db.Integer, db.ForeignKey('users.id'))
    partner_id = db.Column(db.Integer, db.ForeignKey('users.id'), nullable=True)
    attachments = db.relationship('Attachment', backref='contract', lazy='dynamic')
    # 关联消息
    messages = db.relationship('ContractMessage', backref='contract', lazy='dynamic')


class Attachment(db.Model):
    __tablename__ = 'attachments'
    id = db.Column(db.Integer, primary_key=True)
    filename = db.Column(db.String(256), nullable=False)
    filepath = db.Column(db.String(256), nullable=False)
    file_size = db.Column(db.Integer)
    upload_time = db.Column(db.DateTime, default=datetime.utcnow)
    contract_id = db.Column(db.Integer, db.ForeignKey('contracts.id'))


class ContractMessage(db.Model):
    __tablename__ = 'contract_messages'
    id = db.Column(db.Integer, primary_key=True)
    content = db.Column(db.Text, nullable=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    sender_id = db.Column(db.Integer, db.ForeignKey('users.id'))
    sender = db.relationship('User')
    contract_id = db.Column(db.Integer, db.ForeignKey('contracts.id'))