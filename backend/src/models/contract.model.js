/**
 * TrustSign 合同 Sequelize 模型
 *
 * 与阶段三相比，本文件不再是纯内存结构类，
 * 而是正式映射到 MySQL 中的 contracts 表。
 *
 * 重点字段说明：
 * 1. encryptedContent / contentIv / contentAuthTag：AES 密文存储字段
 * 2. latestHash / hashProofs：SHA-256 存证字段
 * 3. signatories / signatures / auditTrail / onChainRecord：JSON 结构化字段
 *
 * 阶段十补充：
 * - creatorUsername：补充发起人账号展示，便于前端同时显示“用户名 + 专属 ID”
 */

const { DataTypes } = require('sequelize');

function defineContractModel(sequelize) {
  return sequelize.define(
    'Contract',
    {
      id: {
        type: DataTypes.INTEGER.UNSIGNED,
        autoIncrement: true,
        primaryKey: true
      },
      contractNo: {
        type: DataTypes.STRING(64),
        allowNull: false,
        unique: true
      },
      title: {
        type: DataTypes.STRING(255),
        allowNull: false
      },
      description: {
        type: DataTypes.STRING(500),
        allowNull: false,
        defaultValue: ''
      },
      creatorUserId: {
        type: DataTypes.STRING(100),
        allowNull: false
      },
      creatorUsername: {
        type: DataTypes.STRING(100),
        allowNull: true
      },
      status: {
        type: DataTypes.STRING(32),
        allowNull: false
      },
      encryptedContent: {
        type: DataTypes.TEXT('long'),
        allowNull: false
      },
      contentIv: {
        type: DataTypes.STRING(255),
        allowNull: false
      },
      contentAuthTag: {
        type: DataTypes.STRING(255),
        allowNull: false
      },
      encryptionAlgorithm: {
        type: DataTypes.STRING(64),
        allowNull: false,
        defaultValue: 'aes-256-gcm'
      },
      hashAlgorithm: {
        type: DataTypes.STRING(64),
        allowNull: false,
        defaultValue: 'sha256'
      },
      latestHash: {
        type: DataTypes.STRING(128),
        allowNull: false
      },
      hashProofs: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: []
      },
      signatories: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: []
      },
      signatures: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: []
      },
      signatureAlgorithm: {
        type: DataTypes.STRING(64),
        allowNull: false,
        defaultValue: 'RSA-SHA256'
      },
      onChainRecord: {
        type: DataTypes.JSON,
        allowNull: true,
        defaultValue: null
      },
      versionNo: {
        type: DataTypes.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 1
      },
      isLocked: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false
      },
      auditTrail: {
        type: DataTypes.JSON,
        allowNull: false,
        defaultValue: []
      },
      submittedAt: {
        type: DataTypes.DATE,
        allowNull: true
      },
      signCompletedAt: {
        type: DataTypes.DATE,
        allowNull: true
      },
      onChainAt: {
        type: DataTypes.DATE,
        allowNull: true
      },
      fulfilledAt: {
        type: DataTypes.DATE,
        allowNull: true
      },
      terminatedAt: {
        type: DataTypes.DATE,
        allowNull: true
      },
      revokedAt: {
        type: DataTypes.DATE,
        allowNull: true
      }
    },
    {
      tableName: 'contracts',
      timestamps: true
    }
  );
}

module.exports = defineContractModel;
