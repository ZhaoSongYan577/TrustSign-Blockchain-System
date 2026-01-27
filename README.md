```
# TrustSign

![Build Status](https://img.shields.io/badge/build-passing-brightgreen)
![Python](https://img.shields.io/badge/python-3.8%2B-blue)
![Vue](https://img.shields.io/badge/vue-3.x-42b883)
![License](https://img.shields.io/badge/license-MIT-green)

**TrustSign** 是一个基于联盟链思想构建的去中心化电子合同管理平台。本项目旨在解决传统电子合同易篡改、举证难、流程不透明等痛点，通过区块链技术保障合同全生命周期的安全性与可追溯性。

> 🎓 **毕业设计作品**

## 核心功能

- **身份与权限管理**：自动分配区块链钱包地址，支持用户与管理员分级权限。
- **在线协商与起草**：支持富文本编辑，实现甲乙双方**双向确认**定稿机制，模拟真实商业谈判流程。
- **电子签名**：集成手写签名板，自动合成防篡改 PDF 文件。
- **区块链存证**：将合同文件哈希值写入以太坊（Ganache）区块链，生成唯一交易哈希 (TxHash)。
- **第三方验真**：提供公开验真入口，支持文件哈希与链上数据秒级比对。
- **社交化协同**：支持通过商户号查找合作伙伴及站内即时通讯。

## 技术栈

| 模块 | 技术选型 | 说明 |
| :--- | :--- | :--- |
| **前端** | Vue 3, Vite, Element Plus | 现代化响应式 UI |
| **后端** | Python Flask, SQLAlchemy | RESTful API 服务与 ORM |
| **区块链** | Ganache, Web3.py | 本地以太坊测试链与交互 SDK |
| **工具** | xhtml2pdf, Vue-Signature-Pad | PDF 生成与手写签名 |
| **数据库** | MySQL 5.7+ | 业务数据持久化 |

## 环境准备

在运行项目之前，请确保本地环境已安装以下软件：

1.  **Python 3.8+**
2.  **Node.js 16+**
3.  **MySQL 5.7+** (推荐使用 phpStudy / 小皮面板)
4.  **Ganache** (GUI 版本，监听端口默认为 `7545`)

## 快速开始

### 1. 数据库配置

请在 MySQL 中创建一个名为 `trustsign_db` 的空数据库：

```sql
CREATE DATABASE trustsign_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

修改后端配置文件 `TrustSign_Refactored/config.py`，更新你的数据库账号密码：

Python

```
SQLALCHEMY_DATABASE_URI = 'mysql+pymysql://root:你的密码@127.0.0.1:3306/trustsign_db'
```

### 2. 启动后端服务

打开终端（Terminal）或 CMD，进入项目根目录：

Bash

```
cd TrustSign_Refactored

# 安装 Python 依赖
pip install -r requirements.txt

# 启动 Flask 服务 (首次运行会自动创建数据表)
python run.py
```

> 后端 API 服务将运行在: `http://127.0.0.1:5000`

### 3. 启动前端服务

打开一个新的终端窗口：

Bash

```
cd trustsign-frontend

# 安装 Node 依赖
npm install

# 启动开发服务器
npm run dev
```

> 前端页面将运行在: `http://localhost:5173`

## 目录结构

Plaintext

```
TrustSign/
├── TrustSign_Refactored/       # 后端项目
│   ├── app/
│   │   ├── models.py           # 数据库模型定义
│   │   ├── routes/             # API 接口路由
│   │   ├── services/           # 业务逻辑 (区块链交互)
│   │   └── utils/              # 工具类 (PDF生成, 加密)
│   ├── config.py               # 全局配置文件
│   └── run.py                  # 启动入口
│
└── trustsign-frontend/         # 前端项目
    ├── src/
    │   ├── views/              # 页面组件 (Login, Dashboard...)
    │   ├── router/             # 路由配置
    │   └── main.js             # Vue 入口
    └── vite.config.js          # Vite 构建配置
```

## 许可证

[MIT License](https://www.google.com/search?q=LICENSE)