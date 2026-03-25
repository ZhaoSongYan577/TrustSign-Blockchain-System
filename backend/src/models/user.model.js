/**
 * TrustSign 用户 Sequelize 模型
 *
 * 该模型用于承载阶段七新增的两类核心能力：
 * 1. 用户注册 / 登录 / JWT 鉴权
 * 2. RSA 密钥管理
 *
 * 阶段十补充：
 * - publicUserId：对外展示的专属 ID，用于合同定向发起与业务隔离
 */

const { DataTypes } = require('sequelize');

function defineUserModel(sequelize) {
  return sequelize.define(
    'User',
    {
      id: {
        type: DataTypes.INTEGER.UNSIGNED,
        autoIncrement: true,
        primaryKey: true
      },
      publicUserId: {
        type: DataTypes.STRING(32),
        allowNull: true,
        unique: true
      },
      username: {
        type: DataTypes.STRING(100),
        allowNull: false,
        unique: true
      },
      passwordHash: {
        type: DataTypes.STRING(255),
        allowNull: false
      },
      role: {
        type: DataTypes.STRING(32),
        allowNull: false,
        defaultValue: 'USER'
      },
      publicKey: {
        type: DataTypes.TEXT('long'),
        allowNull: true
      },
      encryptedPrivateKey: {
        type: DataTypes.TEXT('long'),
        allowNull: true
      },
      privateKeyIv: {
        type: DataTypes.STRING(255),
        allowNull: true
      },
      privateKeyAuthTag: {
        type: DataTypes.STRING(255),
        allowNull: true
      },
      keyEncryptionAlgorithm: {
        type: DataTypes.STRING(64),
        allowNull: true,
        defaultValue: 'aes-256-gcm'
      },
      keyFingerprint: {
        type: DataTypes.STRING(128),
        allowNull: true
      },
      lastLoginAt: {
        type: DataTypes.DATE,
        allowNull: true
      }
    },
    {
      tableName: 'users',
      timestamps: true
    }
  );
}

module.exports = defineUserModel;
