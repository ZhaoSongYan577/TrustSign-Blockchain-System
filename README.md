# TrustSign - 基于区块链的电子合同管理系统 (Blockchain E-Contract System)

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Vue](https://img.shields.io/badge/frontend-Vue3%20%2B%20Vite-42b883)
![Flask](https://img.shields.io/badge/backend-Flask-black)
![Blockchain](https://img.shields.io/badge/blockchain-Ganache%20%2F%20Ethereum-orange)

## 📖 项目简介 (Project Overview)

**TrustSign** 是一个基于联盟链思想构建的去中心化电子合同管理平台。本项目旨在解决传统电子合同易篡改、举证难、流程不透明等痛点，通过区块链技术保障合同全生命周期的安全性与可追溯性。

> 🎓 **毕业设计作品**

## ✨ 核心功能 (Key Features)

* **👥 身份与权限管理**
    * 普通用户注册/登录（系统自动分配区块链钱包地址）。
    * 管理员后台：拥有全局数据看板，可进行用户管理与合同审计。

* **🤝 社交化商业协同**
    * **商户搜索**：通过 Public ID 精准查找合作伙伴。
    * **好友请求**：建立信任连接，方便后续合同往来。
    * **即时通讯**：内置站内信系统，支持合同协商过程中的实时沟通。

* **📝 在线协商与起草 (核心亮点)**
    * **富文本编辑**：支持复杂的合同条款编辑。
    * **双向定稿机制**：模拟真实商业谈判，必须由甲方、乙方**双向确认**条款无误后，合同才可锁定进入签署阶段。
    * **智能变更通知**：在协商阶段，任何一方修改条款，系统会自动重置确认状态并发送通知提醒对方重新审核。

* **✍️ 电子签名与存证**
    * **手写签名板**：集成 Vue-Signature-Pad，支持在线手写签名。
    * **防篡改 PDF 生成**：后端将合同内容与双方签名合成不可编辑的 PDF 文件。
    * **区块链存证**：计算合同文件的 SHA-256 哈希值，写入以太坊（Ganache）区块链，生成唯一的交易哈希 (TxHash)。

* **🔍 第三方验真台**
    * 提供公开的验真页面（无需登录）。
    * 用户上传 PDF 文件，系统自动计算哈希并与链上数据比对，秒级验证文件真伪。

## 🛠️ 技术栈 (Tech Stack)

### 前端 (Frontend)
* **Core**: Vue 3, Vite
* **UI Framework**: Element Plus
* **Tools**: Vue Router, Vue-Signature-Pad, Vue-Quill (富文本编辑器)

### 后端 (Backend)
* **Core**: Python Flask
* **Database**: MySQL (SQLAlchemy ORM)
* **Blockchain**: Web3.py (与以太坊交互)
* **PDF Engine**: xhtml2pdf, ReportLab

### 基础设施 (Infrastructure)
* **Database Server**: MySQL 5.7+ (推荐使用 phpStudy/小皮面板)
* **Blockchain Node**: Ganache (本地以太坊测试链)

## 🚀 本地运行指南 (Installation)

### 1. 环境准备
* 安装 Python 3.8+
* 安装 Node.js 16+
* 安装 MySQL 并创建数据库 `trustsign_db`
* 安装并启动 Ganache（监听端口默认为 7545）

### 2. 后端启动
```bash
cd TrustSign_Refactored
# 安装依赖
pip install -r requirements.txt

# 配置数据库 (请修改 config.py 中的数据库账号密码)
# SQLALCHEMY_DATABASE_URI = 'mysql+pymysql://root:password@127.0.0.1:3306/trustsign_db'

# 启动服务 (首次运行会自动创建数据表)
python run.py
3. 前端启动
Bash
cd trustsign-frontend
# 安装依赖
npm install

# 启动开发服务器
npm run dev
4. 访问系统
前台入口: http://localhost:5173

后端 API: http://localhost:5000

📂 目录结构 (Structure)
Plaintext
TrustSign/
├── app/
│   ├── models.py          # 数据库模型 (User, Contract, ActivityLog...)
│   ├── routes/            # API 路由 (Auth, Contracts, Admin, Social...)
│   ├── services/          # 业务逻辑 (BlockchainService)
│   └── utils/             # 工具类 (PDF生成, 加密)
├── trustsign-frontend/    # Vue3 前端项目
│   ├── src/views/         # 页面组件 (Login, Home, ContractDetail...)
│   └── src/router/        # 路由配置
├── config.py              # 项目配置文件
└── run.py                 # 启动入口
📜 许可证
MIT License


---