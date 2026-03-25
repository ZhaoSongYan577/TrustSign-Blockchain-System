# TrustSign 系统架构与核心代码全解

## 1. 项目定位

TrustSign 是一个前后端分离的电子合同系统，核心目标不是“把合同页面做出来”这么简单，而是围绕“防篡改”和“可信签署”构建一条完整的可信链路：

- 用户身份可信：注册、登录、JWT 鉴权
- 合同正文保密：AES-256-GCM 加密存储
- 内容完整性可核验：SHA-256 哈希存证
- 签署行为可追溯：RSA 数字签名
- 存证结果不可抵赖：Ganache 真实链上锚定
- 结果可交付：PDF 防伪证书
- 第三方可验证：公开核验页面

## 2. 总体架构

### 2.1 分层结构

系统从工程上可以分为 4 层：

1. 前端表现层
2. 后端接口层
3. 业务服务层
4. 数据与存证层

### 2.2 架构流转

完整数据流如下：

1. 浏览器端 Vue 页面发起操作。
2. 前端 API 封装通过 `fetch` 请求后端 Express 接口。
3. Express 路由把请求分发到 Controller。
4. Controller 只做参数接收和响应输出，核心逻辑交给 Service。
5. Service 完成 AES 加密、SHA-256 摘要、RSA 签名、状态流转、上链存证等业务动作。
6. Sequelize 把用户与合同数据持久化到 MySQL。
7. 区块链服务把合同摘要写入 Ganache。
8. 证书服务根据合同数据动态生成 PDF。

## 3. 项目目录结构

## 3.1 根目录

```text
E:\eContractSys
├─ backend
├─ docs
└─ frontend
```

### 3.2 后端目录

```text
backend
├─ .env
├─ package.json
└─ src
   ├─ app.js
   ├─ server.js
   ├─ config
   │  └─ database.js
   ├─ constants
   │  └─ contract-status.js
   ├─ controllers
   │  ├─ auth.controller.js
   │  └─ contract.controller.js
   ├─ crypto
   │  ├─ aes
   │  │  └─ aes256.js
   │  ├─ hash
   │  │  └─ sha256.js
   │  └─ rsa
   │     ├─ rsa-keygen.js
   │     ├─ rsa-sign.js
   │     └─ rsa-verify.js
   ├─ middlewares
   │  └─ auth.middleware.js
   ├─ models
   │  ├─ contract.model.js
   │  ├─ index.js
   │  └─ user.model.js
   ├─ routes
   │  ├─ auth.routes.js
   │  └─ contract.routes.js
   └─ services
      ├─ auth.service.js
      ├─ blockchain.service.js
      ├─ certificate.service.js
      └─ contract.service.js
```

### 3.3 前端目录

```text
frontend
├─ index.html
├─ package.json
├─ vite.config.js
└─ src
   ├─ App.vue
   ├─ main.js
   ├─ api
   │  ├─ auth.js
   │  ├─ contract.js
   │  └─ verification.js
   ├─ router
   │  └─ index.js
   ├─ utils
   │  └─ auth.js
   └─ views
      ├─ admin
      │  └─ AdminDashboard.vue
      ├─ auth
      │  └─ Login.vue
      ├─ user
      │  └─ UserDashboard.vue
      └─ verify
         └─ VerificationPage.vue
```

## 4. 前端架构解读

## 4.1 前端入口

核心文件：

- `frontend/src/main.js`
- `frontend/src/App.vue`
- `frontend/src/router/index.js`

职责说明：

- `main.js`：创建 Vue 实例并挂载路由
- `App.vue`：全局顶部导航、登录态显示、退出登录
- `router/index.js`：路由表和登录守卫

### 4.2 路由设计

当前前端只有 4 个核心页面：

- `/login` 登录/注册页
- `/` 普通用户工作台
- `/admin` 管理员看板
- `/verify` 第三方核验页

守卫逻辑：

- 未登录不能访问 `/` 和 `/admin`
- 非管理员不能访问 `/admin`
- 已登录用户再访问 `/login` 会被自动重定向
- `/verify` 对外公开

这套设计体现的是“业务页受控，核验页开放”的产品思路。

### 4.3 前端会话管理

文件位置：

- `frontend/src/utils/auth.js`

核心机制：

- `localStorage` 保存 token 与用户信息
- `getAccessToken()` 读取 JWT
- `getAuthUser()` 读取当前用户
- `saveAuthSession()` 写入登录态
- `clearAuthSession()` 清空登录态
- 使用自定义事件 `trustsign-auth-changed` 同步全局状态

这意味着当前系统是典型的前端持久会话方案。

### 4.4 前端 API 封装

文件位置：

- `frontend/src/api/auth.js`
- `frontend/src/api/contract.js`
- `frontend/src/api/verification.js`

核心特点：

- 所有请求统一经 `requestJson()` 发出
- 自动给已登录请求附带 `Authorization: Bearer <token>`
- 文件下载单独使用 `requestBlob()`
- 默认后端地址是 `http://localhost:3000/api`

### 4.5 页面职责

#### 登录页 `Login.vue`

负责：

- 注册
- 登录
- 登录成功后根据角色自动跳转

#### 用户工作台 `UserDashboard.vue`

负责：

- 拉取个人资料
- 生成并托管 RSA 密钥对
- 创建合同草稿
- 提交签署
- 发起合同签名
- 发起链上存证
- 下载 PDF 防伪证书

#### 管理员看板 `AdminDashboard.vue`

负责：

- 拉取全局合同列表
- 按状态统计
- 标记异常关注合同
- 表格化展示全局监控视图

#### 第三方核验页 `VerificationPage.vue`

负责：

- 根据合同 ID 发起核验
- 支持文本、文件内容、哈希三种输入方式
- 直观展示比对结果

## 5. 后端架构解读

## 5.1 启动流程

入口文件：

- `backend/src/server.js`
- `backend/src/app.js`

启动顺序：

1. `server.js` 读取 `.env`
2. 调用 `syncDatabase()`
3. `syncDatabase()` 内部先保证数据库存在，再鉴权，再自动建表
4. 初始化成功后启动 Express HTTP 服务

`app.js` 中挂载的接口：

- `GET /health`
- `GET /api`
- `app.use('/api/auth', authRoutes)`
- `app.use('/api/contracts', contractRoutes)`

### 5.2 路由层

#### 认证路由 `backend/src/routes/auth.routes.js`

- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`
- `POST /api/auth/key-pair`

其中：

- `/me` 和 `/key-pair` 需要登录

#### 合同路由 `backend/src/routes/contract.routes.js`

公开接口：

- `POST /api/contracts/:contractId/integrity/verify`

登录后接口：

- `GET /api/contracts`
- `POST /api/contracts`
- `GET /api/contracts/:contractId`
- `GET /api/contracts/:contractId/certificate`
- `POST /api/contracts/:contractId/submit`
- `POST /api/contracts/:contractId/sign`
- `POST /api/contracts/:contractId/on-chain`
- `POST /api/contracts/:contractId/revoke`
- `POST /api/contracts/:contractId/terminate`
- `POST /api/contracts/:contractId/fulfill`

### 5.3 Controller 层

文件位置：

- `backend/src/controllers/auth.controller.js`
- `backend/src/controllers/contract.controller.js`

Controller 层特点很清晰：

- 不直接写复杂业务逻辑
- 只负责接收参数
- 调用 Service
- 返回统一 JSON 格式
- 统一交给全局异常中间件处理错误

这是典型的“瘦 Controller，厚 Service”设计。

## 6. MySQL 数据库设计

## 6.1 数据库初始化机制

文件位置：

- `backend/src/config/database.js`
- `backend/src/models/index.js`

实现逻辑：

- 使用 `mysql2/promise` 先连接 MySQL 服务本身
- 执行 `CREATE DATABASE IF NOT EXISTS`
- 再由 Sequelize 连接目标库
- 调用 `sequelize.sync()` 自动建表

这意味着答辩时不需要手工写 SQL 建库脚本，系统首次启动即可自动完成基础初始化。

## 6.2 `users` 表结构

模型文件：

- `backend/src/models/user.model.js`

主要字段如下：

| 字段名 | 类型 | 说明 |
| --- | --- | --- |
| `id` | `INTEGER UNSIGNED` | 用户主键，自增 |
| `username` | `STRING(100)` | 用户名，唯一 |
| `passwordHash` | `STRING(255)` | bcrypt 加密后的密码 |
| `role` | `STRING(32)` | 角色，`USER` 或 `ADMIN` |
| `publicKey` | `TEXT('long')` | 公钥，明文保存 |
| `encryptedPrivateKey` | `TEXT('long')` | AES 加密后的私钥密文 |
| `privateKeyIv` | `STRING(255)` | 私钥加密用 IV |
| `privateKeyAuthTag` | `STRING(255)` | GCM 认证标签 |
| `keyEncryptionAlgorithm` | `STRING(64)` | 默认 `aes-256-gcm` |
| `keyFingerprint` | `STRING(128)` | 公钥指纹，实质上是公钥 SHA-256 |
| `lastLoginAt` | `DATE` | 最近登录时间 |
| `createdAt` | `DATE` | 创建时间 |
| `updatedAt` | `DATE` | 更新时间 |

设计亮点：

- 密码不明文存储，只存 `passwordHash`
- 公钥可公开
- 私钥不明文入库，而是二次 AES 加密
- 用户身份与签名能力绑定

## 6.3 `contracts` 表结构

模型文件：

- `backend/src/models/contract.model.js`

主要字段如下：

| 字段名 | 类型 | 说明 |
| --- | --- | --- |
| `id` | `INTEGER UNSIGNED` | 合同主键 |
| `contractNo` | `STRING(64)` | 合同编号，唯一 |
| `title` | `STRING(255)` | 合同标题 |
| `description` | `STRING(500)` | 合同描述 |
| `creatorUserId` | `STRING(100)` | 发起人账号 |
| `status` | `STRING(32)` | 合同状态 |
| `encryptedContent` | `TEXT('long')` | AES 密文 |
| `contentIv` | `STRING(255)` | 正文加密 IV |
| `contentAuthTag` | `STRING(255)` | 正文加密认证标签 |
| `encryptionAlgorithm` | `STRING(64)` | 默认 `aes-256-gcm` |
| `hashAlgorithm` | `STRING(64)` | 默认 `sha256` |
| `latestHash` | `STRING(128)` | 当前最新哈希摘要 |
| `hashProofs` | `JSON` | 历史摘要证明数组 |
| `signatories` | `JSON` | 签署人列表 |
| `signatures` | `JSON` | RSA 签名结果列表 |
| `signatureAlgorithm` | `STRING(64)` | 默认 `RSA-SHA256` |
| `onChainRecord` | `JSON` | 真实链上交易回执摘要 |
| `versionNo` | `INTEGER UNSIGNED` | 版本号 |
| `isLocked` | `BOOLEAN` | 是否锁定 |
| `auditTrail` | `JSON` | 审计轨迹 |
| `submittedAt` | `DATE` | 提交签署时间 |
| `signCompletedAt` | `DATE` | 完成签署时间 |
| `onChainAt` | `DATE` | 上链时间 |
| `fulfilledAt` | `DATE` | 履约完成时间 |
| `terminatedAt` | `DATE` | 终止时间 |
| `revokedAt` | `DATE` | 撤销时间 |
| `createdAt` | `DATE` | 创建时间 |
| `updatedAt` | `DATE` | 更新时间 |

设计亮点：

- 正文与摘要分离存储
- 密文保证隐私
- 哈希保证内容指纹可比对
- 签名列表记录谁在什么时候签了什么摘要
- 链上记录保存真实存证结果
- 审计轨迹记录每一个关键动作

## 7. 合同状态机设计

文件位置：

- `backend/src/constants/contract-status.js`

系统支持的状态：

- `DRAFT`
- `PENDING`
- `SIGNED`
- `ONCHAIN`
- `FULFILLED`
- `TERMINATED`
- `REVOKED`

允许的核心流转：

- `DRAFT -> PENDING`
- `DRAFT -> REVOKED`
- `PENDING -> SIGNED`
- `PENDING -> TERMINATED`
- `PENDING -> REVOKED`
- `SIGNED -> ONCHAIN`
- `SIGNED -> TERMINATED`
- `ONCHAIN -> FULFILLED`
- `ONCHAIN -> TERMINATED`

工程意义：

- 避免乱跳状态
- 保证业务链条合法
- 方便答辩时解释“系统不是随便改状态，而是按照状态机推进”

## 8. 密码学核心代码位置与作用

## 8.1 AES-256-GCM 对称加密

文件位置：

- `backend/src/crypto/aes/aes256.js`

核心能力：

- `normalizeAesKey()`：标准化 32 字节密钥
- `generateAesKey()`：生成随机 AES 密钥
- `encrypt()`：加密明文，返回 `iv`、`ciphertext`、`authTag`
- `decrypt()`：解密并验证 GCM 认证标签

在系统中的实际用途：

1. 合同正文入库前加密
2. 用户私钥入库前加密

为什么用 GCM：

- 不只保密，还能检测密文是否被篡改
- 很适合“敏感内容 + 完整性要求高”的电子合同场景

## 8.2 SHA-256 哈希

文件位置：

- `backend/src/crypto/hash/sha256.js`

核心能力：

- `hashToHex()`：生成十六进制摘要
- `hashToBase64()`：生成 Base64 摘要
- `createHashProof()`：生成标准化哈希证明对象

在系统中的实际用途：

1. 对合同正文生成摘要
2. 对公钥生成指纹
3. 在第三方核验时重新计算比对

## 8.3 RSA 密钥生成

文件位置：

- `backend/src/crypto/rsa/rsa-keygen.js`

核心能力：

- 生成 2048 位 RSA 公私钥对
- 返回 PEM 格式公钥和私钥
- 同时返回公钥指纹

注意：

- 当前实际前端页面使用浏览器 Web Crypto API 生成密钥对
- 后端这个工具更像是系统内置的标准 RSA 生成模块和备用能力说明

## 8.4 RSA 签名

文件位置：

- `backend/src/crypto/rsa/rsa-sign.js`

核心能力：

- `signPayload(payload, privateKey)`
- 算法默认 `RSA-SHA256`
- 返回 Base64 格式签名值

系统中的真实用法：

- 对 `contract.latestHash` 签名
- 不是直接签整份合同正文

这样做的好处：

- 待签内容长度固定
- 验签稳定
- 更符合数字签名工程实践

## 8.5 RSA 验签

文件位置：

- `backend/src/crypto/rsa/rsa-verify.js`

核心能力：

- `verifySignature(payload, signature, publicKey)`

作用：

- 判断签名是否对应正确公钥
- 判断签名对应内容是否被篡改

虽然当前页面主展示的是哈希核验，但这部分代码为论文答辩提供了完整的签名闭环理论支撑。

## 9. 认证与授权机制

## 9.1 密码处理

文件位置：

- `backend/src/services/auth.service.js`

实现方式：

- 注册时使用 `bcrypt.hash(password, 10)`
- 登录时用 `bcrypt.compare()`

因此系统并不保存明文密码。

## 9.2 JWT 签发

同一文件内：

- `buildAccessToken(user)`

JWT 载荷包含：

- `sub`：用户 ID
- `username`
- `role`

默认有效期：

- `7d`

## 9.3 鉴权中间件

文件位置：

- `backend/src/middlewares/auth.middleware.js`

逻辑：

1. 从请求头读取 `Authorization: Bearer token`
2. 用 `JWT_SECRET` 验证 token
3. 从数据库查出当前用户
4. 挂载到 `req.user`

这保证了：

- 前端传的不是伪造身份
- 后端所有关键操作都能绑定真实用户

## 10. 业务服务层核心逻辑

## 10.1 认证服务 `auth.service.js`

关键函数：

- `register()`
- `login()`
- `getMyProfile()`
- `saveMyKeyPair()`
- `getManagedPrivateKeyForUser()`

重点说明：

- 上传私钥时，后端并不明文保存
- 调用 `encrypt()` 对私钥做 AES-256-GCM 二次加密
- 对公钥用 `hashToHex()` 生成指纹

## 10.2 合同服务 `contract.service.js`

这是后端最核心的业务文件。

关键函数如下。

### `createContract()`

完成：

- 校验标题与正文
- 规范化签署人列表
- 使用 AES 加密正文
- 生成 SHA-256 哈希证明
- 创建 `DRAFT` 合同
- 写入审计轨迹

### `submitContractForSign()`

完成：

- 检查当前合同必须是 `DRAFT`
- 只有发起人或管理员可提交
- 推进状态到 `PENDING`

### `signContract()`

完成：

- 检查当前合同必须是 `PENDING`
- 检查当前用户是否在签署人列表中
- 若前端未传私钥，则自动读取托管私钥
- 对 `latestHash` 执行 RSA 签名
- 写入 `signatures`
- 更新签署进度
- 全员签完后自动推进到 `SIGNED`

### `anchorContractOnChain()`

完成：

- 检查合同必须已完成签署
- 调用区块链服务把哈希写入 Ganache
- 回填 `txHash`、`blockNumber` 等真实链上信息
- 状态推进到 `ONCHAIN`

### `verifyContractIntegrity()`

支持 3 类输入：

- `filePath`
- `rawContent`
- `hashValue`

逻辑：

1. 根据输入重新计算或读取哈希
2. 与数据库中的 `latestHash` 比较
3. 返回是否匹配
4. 将核验动作写入 `auditTrail`

### `downloadContractCertificate()`

逻辑：

- 只有 `ONCHAIN` 状态可下载
- 调用 PDF 证书服务动态生成文件

## 11. 区块链存证实现

文件位置：

- `backend/src/services/blockchain.service.js`

这部分是毕业设计非常关键的亮点。

### 11.1 核心思路

系统没有部署复杂智能合约，而是采用更轻量、答辩更容易讲清楚的方式：

- 直接向 Ganache 发送一笔空转账交易
- 把合同 SHA-256 摘要写入交易 `data`

### 11.2 实现步骤

1. 创建 `ethers.JsonRpcProvider`
2. 连接本地 Ganache 节点
3. 选择一个发送方账户
4. 调用 `eth_sendTransaction`
5. `data` 字段写入标准化后的 32 字节摘要
6. 等待链上确认
7. 回收交易回执与区块信息

### 11.3 返回的真实链上字段

- `txHash`
- `from`
- `to`
- `chainId`
- `blockNumber`
- `blockHash`
- `blockTime`
- `gasUsed`
- `anchoredHash`
- `anchoredAt`
- `rpcUrl`

### 11.4 设计价值

这种方案的优点非常适合毕业设计：

- 真实上链，不是模拟字符串
- 有真实交易哈希和区块高度
- 不泄露合同正文，只上链摘要
- 讲解简单，工程实现闭环清晰

## 12. PDF 防伪证书实现

文件位置：

- `backend/src/services/certificate.service.js`

核心能力：

- 使用 `pdfkit` 动态生成 PDF
- 绘制全页斜体水印 `TrustSign 防伪存证`
- 输出合同基础信息、签署记录、链上存证信息

证书中主要展示：

- 合同编号
- 合同标题
- 发起人
- 当前状态
- 创建时间
- 上链时间
- SHA-256 摘要
- 签署方账号与签署时间
- 交易哈希
- 区块高度
- 区块哈希
- 链上时间

这使系统从“技术演示”走向“可交付证明材料”。

## 13. 第三方核验能力

前端页面：

- `frontend/src/views/verify/VerificationPage.vue`

前端接口：

- `frontend/src/api/verification.js`

后端能力：

- `backend/src/services/contract.service.js` 中的 `verifyContractIntegrity()`

这一能力的本质是：

- 第三方不需要知道合同明文存在哪里
- 只要拿到合同原文或摘要，就能对照系统存证判断是否被改动

这正是“防篡改系统”最核心的落地价值。

## 14. 当前系统的安全设计亮点

可以从论文和答辩两个角度总结。

### 14.1 机密性

- 合同正文使用 AES-256-GCM 密文存储
- 用户私钥使用 AES-256-GCM 二次加密存储

### 14.2 完整性

- 合同正文在创建时计算 SHA-256
- 第三方核验时重新计算并比对摘要

### 14.3 身份真实性

- 用户登录基于 JWT
- 签署操作绑定当前登录用户

### 14.4 不可抵赖性

- 合同摘要完成 RSA 签名
- 哈希摘要真实写入 Ganache 区块链

### 14.5 可审计性

- 合同对象维护 `auditTrail`
- 可追踪创建、提交、签署、上链、核验等关键动作

## 15. 可以在答辩中重点点名的代码文件

如果导师要求“打开代码给我看”，优先展示以下文件，最有说服力：

1. `backend/src/models/contract.model.js`
   说明合同表既保存密文，又保存摘要、签名、上链结果和审计日志。
2. `backend/src/services/contract.service.js`
   说明系统主业务闭环全部集中在这里。
3. `backend/src/crypto/aes/aes256.js`
   说明正文和私钥为什么能密文存储。
4. `backend/src/crypto/hash/sha256.js`
   说明防篡改比对的数学基础。
5. `backend/src/crypto/rsa/rsa-sign.js`
   说明数字签名的工程实现。
6. `backend/src/services/blockchain.service.js`
   说明为什么这不是假上链，而是真正调用 Ganache 交易。
7. `backend/src/services/certificate.service.js`
   说明系统可以生成可视化防伪证书。
8. `frontend/src/views/user/UserDashboard.vue`
   说明前端完整串起了创建、签署、上链、下载证书流程。
9. `frontend/src/views/verify/VerificationPage.vue`
   说明第三方核验是独立页面，不依赖后台管理员操作。

## 16. 一句话架构总结

TrustSign 的架构核心可以概括为：

`Vue 页面负责交互，Express 接口负责编排，Service 层负责密码学与业务流转，MySQL 负责持久化，Ganache 负责可信存证，PDF 负责结果证明，核验页负责对外验证。`
