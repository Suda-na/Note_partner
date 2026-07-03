# NotePartner - 协作式笔记管理系统

<div align="center">

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Java](https://img.shields.io/badge/Java-17-orange.svg)
![React](https://img.shields.io/badge/React-18/19-61DAFB.svg)
![Spring Boot](https://img.shields.io/badge/Spring%20Boot-3.2.5-6DB33F.svg)
![Spring Cloud](https://img.shields.io/badge/Spring%20Cloud-2023.0.1-6DB33F.svg)
![TypeScript](https://img.shields.io/badge/TypeScript-5.5/6.0-3178C6.svg)
![Yjs](https://img.shields.io/badge/Yjs-13.6.18-FF6B6B.svg)
![TipTap](https://img.shields.io/badge/TipTap-2.5-FF9800.svg)

**一个支持实时协作、AI 辅助、知识图谱的现代化笔记管理平台**

[在线演示](#) · [文档](#) · [问题反馈](https://github.com/your-username/NotePartner/issues)

</div>

---

## 目录

- [这是什么？给谁用？](#这是什么给谁用)
- [截图预览](#截图预览)
- [核心功能](#核心功能)
- [技术栈详情](#技术栈详情)
- [技术选型](#技术选型)
- [快速开始](#快速开始)
- [本地运行](#本地运行)
- [项目结构](#项目结构)
- [API 端点概览](#api-端点概览)
- [关键 PR 与里程碑](#关键-pr-与里程碑)
- [部署指南](#部署指南)
- [测试](#测试)
- [常见问题](#常见问题)
- [性能优化建议](#性能优化建议)
- [安全特性](#安全特性)
- [当前限制](#当前限制)
- [后续计划](#后续计划)
- [贡献指南](#贡献指南)
- [开源协议](#开源协议)
- [致谢](#致谢)

---

## 这是什么？给谁用？

**NotePartner** 是一个面向**团队协作**和**知识管理**场景的笔记系统。它解决了以下痛点：

| 痛点 | 解决方案 |
|------|----------|
| 多人编辑同一文档时版本混乱 | 基于 Yjs CRDT 的实时协作编辑，多人光标可见，STOMP 广播在线状态 |
| 笔记越积越多，找不到关联内容 | 知识图谱可视化（react-force-graph-2d），自动发现笔记间的关系 |
| 写作效率低，缺乏智能辅助 | AI 摘要、润色、扩写、精简、翻译、标签推荐（DeepSeek API） |
| 手动排版耗时 | 笔记模板库（7 个预置模板），一键套用 |
| 误删或误改难以恢复 | 版本历史 + 一键回滚 |
| 断网时无法继续工作 | PWA 离线支持（Service Worker + Workbox） |

**目标用户**：
- 需要团队协作的知识工作者（产品、研发、运营）
- 需要管理大量笔记的研究人员、学生
- 希望用 AI 提升写作效率的内容创作者

---

## 截图预览

<div align="center">
  <img src="docs/screenshots/login.png" alt="登录页面" width="30%" />
  <img src="docs/screenshots/notes.png" alt="笔记列表" width="30%" />
  <img src="docs/screenshots/collaboration.png" alt="实时协作" width="30%" />
</div>

<div align="center">
  <img src="docs/screenshots/knowledge-graph.png" alt="知识图谱" width="30%" />
  <img src="docs/screenshots/ai-summary.png" alt="AI 摘要" width="30%" />
  <img src="docs/screenshots/admin-dashboard.png" alt="管理后台" width="30%" />
</div>

> 截图目录：`docs/screenshots/`，可自行替换

---

## 核心功能

### 1. 实时协作编辑
- **多人同时编辑**同一笔记，基于 Yjs CRDT 算法，变更实时同步，自动解决冲突
- **光标可见**，看到其他协作者的位置和颜色标识（TipTap Collaboration Cursor）
- **加入/离开通知**，了解谁在线（STOMP 广播在线状态）
- **离线持久化**，IndexedDB 本地存储（y-indexeddb），断网后自动同步
- **独立协作服务**，y-websocket Server 运行在 8082 端口，与主服务解耦
- **权限控制**，创建者/编辑者/只读者三级权限，实时同步协作者列表

### 2. AI 智能辅助
- **摘要生成**：一键提炼笔记要点，支持自定义摘要长度
- **内容润色**：优化文字表达，提升可读性
- **智能扩写**：基于现有内容扩展，丰富细节
- **内容精简**：压缩冗余信息，保留核心内容
- **内容翻译**：多语言翻译，支持中英日韩等语言
- **标签推荐**：自动分析内容推荐标签，提升分类效率
- **流式响应**：实时显示 AI 生成内容，无需等待完整结果
- 底层使用 Spring AI OpenAI Starter + DeepSeek API，兼容 OpenAI 格式

### 3. 知识图谱
- **可视化展示**笔记和标签的关系网络
- **自动发现**共享相同标签的笔记关联
- 支持缩放、居中、刷新操作
- 基于 react-force-graph-2d 实现

### 4. 笔记模板库
- 预置 7 个系统模板：会议记录、周报、学习笔记、项目计划、日记、待办清单、阅读笔记
- 支持**分类筛选**和**关键词搜索**
- 一键套用，快速创建结构化笔记

### 5. 版本历史与回滚
- 自动保存笔记版本历史
- 支持**版本对比**和**一键回滚**
- 防止误删误改，数据安全有保障

### 6. 离线支持 (PWA)
- Service Worker 缓存策略
- 断网时可继续查看已缓存笔记
- 网络恢复后自动同步

### 7. 管理后台（React 19 + Vite 8）
- **仪表盘**：实时统计、可拖拽自定义布局（react-grid-layout）、数据导出（Excel/PDF/PNG）、多图表类型（recharts）
- **用户管理**：注册审批、角色分配、状态管理、用户详情
- **笔记管理**：内容审核、批量操作、协作者管理
- **标签管理**：创建、合并、统计分析
- **内容审核**：关键词规则审核、状态筛选
- **AI 配置**：开关控制、用量统计、使用趋势分析
- **模板管理**：系统/自定义模板的增删改查
- **操作日志**：系统操作日志查看与筛选
- **系统设置**：站点配置、功能开关（仅超级管理员可修改）

---

## 技术栈详情

### 前端技术栈

| 技术 | 版本 | 用途 |
|------|------|------|
| React | 18.2.0 | 用户前端框架 |
| React | 19.2.6 | 管理后台框架 |
| TypeScript | 5.5.4 / 6.0.2 | 类型安全 |
| Redux Toolkit | 2.2.1 / 2.12.0 | 状态管理 |
| Material-UI | 6.1.0 / 9.1.1 | UI 组件库 |
| TipTap | 2.5.0 | 富文本编辑器 |
| Yjs | 13.6.18 | CRDT 实时协作 |
| y-websocket | 2.0.4 | WebSocket 通信 |
| y-indexeddb | 9.0.12 | 本地持久化 |
| react-force-graph-2d | 1.29.1 | 知识图谱可视化 |
| Recharts | 3.8.1 | 图表库 |
| Vite | 8.0.12 | 管理后台构建工具 |
| Workbox | 7.0.0 | PWA Service Worker |

### 后端技术栈

| 技术 | 版本 | 用途 |
|------|------|------|
| Spring Boot | 3.2.5 | 后端框架 |
| Spring Cloud | 2023.0.1 | 微服务框架 |
| Spring Cloud Alibaba | 2023.0.1.0 | 微服务扩展 |
| Spring AI | 1.0.0-M6 | AI 能力集成 |
| Spring Security | - | 安全认证 |
| Spring Data JPA | - | 数据访问 |
| Spring WebSocket | - | 实时通信 |
| MySQL | 8.0+ | 关系数据库 |
| Redis | 6.0+ | 分布式缓存 |
| Caffeine | - | 本地缓存 |
| JWT (jjwt) | 0.11.5 | Token 认证 |
| Lombok | 1.18.32 | 代码简化 |
| ModelMapper | 3.2.0 | 对象映射 |
| Knife4j | 4.4.0 | API 文档 |
| MinIO | 8.5.7 | 对象存储（微服务版） |
| Redisson | 3.27.0 | 分布式锁 |
| Seata | 2.0.0 | 分布式事务 |

### 协作服务技术栈

| 技术 | 版本 | 用途 |
|------|------|------|
| Node.js | 18+ | 运行环境 |
| Express | 4.19.2 | HTTP 服务 |
| ws | 8.18.0 | WebSocket 服务 |
| Yjs | 13.6.18 | CRDT 算法实现 |
| y-websocket | 2.0.4 | WebSocket 协议 |
| ioredis | 5.4.1 | Redis 客户端 |
| jsonwebtoken | 9.0.2 | JWT 验证 |
| axios | 1.7.2 | HTTP 请求 |
| Nacos | 2.6.0 | 服务注册发现 |

---

## 技术选型

### 为什么选这些技术？

| 层级 | 技术选择 | 选型理由 |
|------|----------|----------|
| **用户前端** | React 18 + TypeScript + CRA | 生态成熟、类型安全、社区活跃 |
| **管理后台** | React 19 + TypeScript + Vite 8 | 更快的 HMR、最新 React 特性 |
| **状态管理** | Redux Toolkit + RTK Query | 官方推荐、内置缓存、减少样板代码 |
| **UI 组件库** | Material-UI (MUI) 6 / 9 | 设计规范完善、组件丰富、主题定制灵活 |
| **富文本编辑** | TipTap + Yjs CRDT | 可扩展编辑器框架、冲突自动解决 |
| **后端单体** | Spring Boot 3.2.5 | 企业级标准、自动配置、生态完善 |
| **后端微服务** | Spring Cloud 2023.0 + Nacos + Sentinel | 服务发现、配置中心、流量控制、熔断降级 |
| **数据库** | MySQL 8 | 开源免费、性能优秀、社区支持好 |
| **缓存** | Redis + Caffeine | Redis 分布式缓存、Caffeine 本地缓存双层架构 |
| **实时通信** | Yjs WebSocket + STOMP | Yjs 处理文档协作、STOMP 广播在线状态 |
| **AI 能力** | Spring AI + DeepSeek API | Spring 官方 AI 集成、兼容 OpenAI 格式 |
| **知识图谱** | react-force-graph-2d | 轻量级力导向图可视化 |
| **图表** | Recharts | React 声明式图表库 |

### 架构设计

项目提供两种部署架构：

#### 单体架构（NotePartnerServer）

```
┌─────────────────────────────────────────────────────────────┐
│                        客户端层                              │
├──────────────┬──────────────┬────────────────────────────────┤
│  用户前端    │   管理后台   │         PWA 离线               │
│ (React 18)   │(React 19+Vite)│    (Service Worker)           │
└──────┬───────┴──────┬───────┴────────────────────────────────┘
       │              │
       ▼              ▼
┌─────────────────────────────────────────────────────────────┐
│                Spring Boot 3.2.5 单体服务                    │
│     Spring Security (JWT) │ WebSocket (STOMP) │ Spring AI    │
├─────────────────────────────────────────────────────────────┤
│  Controllers: Note, Auth, User, Label, AI, Admin,           │
│               Version, Template, KnowledgeGraph, File       │
└─────────────────────────┬───────────────────────────────────┘
                          │
┌─────────────────────────────────────────────────────────────┐
│                      数据层                                  │
│       MySQL 8 (持久化) + Redis/Caffeine (缓存)               │
└─────────────────────────────────────────────────────────────┘
                          │
┌─────────────────────────────────────────────────────────────┐
│              协作服务 (y-websocket, 端口 8082)                │
│       Yjs CRDT 文档同步 + JWT 认证 + Redis 持久化             │
└─────────────────────────────────────────────────────────────┘
```

#### 微服务架构（NotePartnerCloud）

```
┌─────────────────────────────────────────────────────────────┐
│                        客户端层                              │
└──────────────────────────┬──────────────────────────────────┘
                           │
┌──────────────────────────▼──────────────────────────────────┐
│              Spring Cloud Gateway (API 网关)                 │
│              Sentinel 限流 + JWT 认证                        │
└──────┬───────┬───────┬───────┬───────┬───────┬──────────────┘
       │       │       │       │       │       │
       ▼       ▼       ▼       ▼       ▼       ▼
┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐
│ Auth │ │ User │ │ Note │ │Label │ │ Admin│ │  AI  │
│ 服务 │ │ 服务 │ │ 服务 │ │ 服务 │ │ 服务 │ │ 服务 │
└──┬───┘ └──┬───┘ └──┬───┘ └──┬───┘ └──┬───┘ └──┬───┘
   │        │        │        │        │        │
   ▼        ▼        ▼        ▼        ▼        ▼
┌─────────────────────────────────────────────────────────────┐
│         Nacos (服务注册/配置中心) + MySQL + Redis             │
│         Sentinel (流控规则持久化)                             │
└─────────────────────────────────────────────────────────────┘
                          │
┌─────────────────────────────────────────────────────────────┐
│              协作服务 (y-websocket, 端口 8082)                │
│       Yjs CRDT 文档同步 + JWT 认证 + Redis 持久化             │
└─────────────────────────────────────────────────────────────┘
```

---

## 快速开始

想要快速体验？三步启动完整系统：

```bash
# 1. 启动后端服务
cd NotePartnerServer && ./mvnw spring-boot:run

# 2. 启动协作服务（新终端）
cd NotePartnerCloud/notepartner-collaboration-service && npm install && npm start

# 3. 启动前端（新终端）
cd NotePartnerFrontend && npm install && npm start
```

访问 http://localhost:3000 即可开始使用！

---

## 本地运行

### 环境要求

- **Java**: 17+
- **Node.js**: 18+ (推荐 20 LTS)
- **npm**: 9+ 或 **yarn**: 1.22+
- **MySQL**: 8.0+
- **Redis**: 6.0+（可选，设 `CACHE_TYPE=simple` 回退到 Caffeine 本地缓存）
- **Nacos**: 2.3.x（仅微服务架构需要）
- **协作服务**: Node.js 环境，用于运行 y-websocket Server（端口 8082）

### 1. 克隆项目

```bash
git clone https://github.com/your-username/NotePartner.git
cd NotePartner
```

### 2. 数据库初始化

```bash
# 创建数据库
mysql -u root -p -e "CREATE DATABASE notepartner CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"

# 导入表结构
mysql -u root -p notepartner < sql/notepartner_schema.sql

# 导入示例数据（可选）
mysql -u root -p notepartner < sql/notepartner_sample_data.sql
```

### 3. 启动后端

```bash
cd NotePartnerServer

# 配置环境变量（可选，application.properties 中已有开发默认值）
export DB_URL="jdbc:mysql://localhost:3306/notepartner?serverTimezone=Asia/Shanghai&allowPublicKeyRetrieval=true&useSSL=false&characterEncoding=UTF-8"
export DB_USERNAME="root"
export DB_PASSWORD="your_password"
export JWT_SECRET="your-strong-secret-key-at-least-64-characters-long"
export AI_API_KEY="sk-your-deepseek-api-key"

# 启动
./mvnw spring-boot:run
# 或 Windows
mvnw.cmd spring-boot:run
```

后端默认运行在 `http://localhost:8080`，API 前缀 `/api/v1`

> **微服务架构**：如需使用微服务版本，参见 `NotePartnerCloud/README.md`，需要先启动 Nacos。

### 4. 启动用户前端

```bash
cd NotePartnerFrontend

# 安装依赖
npm install

# 启动开发服务器
npm start
```

前端默认运行在 `http://localhost:3000`

### 5. 启动管理后台

```bash
cd NotePartnerAdmin

# 安装依赖
npm install

# 启动开发服务器
npm run dev
```

管理后台默认运行在 `http://localhost:5173`

### 6. 启动协作服务（实时编辑必需）

```bash
cd NotePartnerCloud/notepartner-collaboration-service

# 复制环境变量文件并修改
cp .env.example .env

# 编辑 .env，确保 JWT_SECRET 与后端一致
# JWT_SECRET=notepartner-jwt-secret-key-for-gateway-2024-must-be-at-least-32-bytes

# 安装依赖
npm install

# 启动协作服务
npm start

# 或使用开发模式（自动重启）
npm run dev
```

协作服务默认运行在 `ws://localhost:8082/ws/collab`

> **重要**：协作服务的 `JWT_SECRET` 必须与后端 `application.properties` 中的 `jwt.secret` 保持一致，否则 WebSocket 连接会被拒绝。

### 环境变量配置

#### 后端环境变量

| 变量名 | 默认值 | 说明 |
|--------|--------|------|
| `DB_URL` | `jdbc:mysql://localhost:3306/notepartner?...` | 数据库连接 URL |
| `DB_USERNAME` | `root` | 数据库用户名 |
| `DB_PASSWORD` | `884147` | 数据库密码 |
| `JWT_SECRET` | (内置默认值) | JWT 签名密钥，生产环境必须修改 |
| `REDIS_HOST` | `localhost` | Redis 主机地址 |
| `REDIS_PORT` | `6379` | Redis 端口 |
| `CACHE_TYPE` | `redis` | 缓存类型，设为 `simple` 回退到 Caffeine 本地缓存 |
| `AI_API_KEY` | (内置默认值) | DeepSeek API Key |
| `AI_BASE_URL` | `https://api.deepseek.com` | AI 服务地址 |
| `SERVER_PORT` | `8080` | 服务端口 |
| `CORS_ORIGIN_URL` | `http://localhost` | 前端域名 |
| `CORS_ORIGIN_PORT` | `3000` | 前端端口 |
| `IMAGE_UPLOAD_DIR` | `uploads` | 文件上传目录 |
| `SHOW_SQL` | `false` | 是否显示 SQL 日志 |

#### 前端环境变量

创建 `NotePartnerFrontend/.env` 文件：

```env
# 后端 API 地址
REACT_APP_API_BASE_URL=http://localhost:8080

# 实时协作 WebSocket 地址（直连协作服务）
REACT_APP_COLLAB_WS_URL=ws://localhost:8082/ws/collab

# 开发模式配置
REACT_APP_ENV=development

# 超时时间设置（毫秒）
REACT_APP_REQUEST_TIMEOUT=30000
```

#### 协作服务环境变量

创建 `NotePartnerCloud/notepartner-collaboration-service/.env` 文件：

```env
# 服务端口
PORT=8082

# Redis 配置（建议独立 database）
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
REDIS_DB=7

# JWT 配置（必须与 auth-service / gateway 一致）
JWT_SECRET=notepartner-jwt-secret-key-for-gateway-2024-must-be-at-least-32-bytes

# 内部 note-service 地址（不经过网关）
NOTE_SERVICE_URL=http://localhost:8083
NOTE_SERVICE_API_PREFIX=/api/v1

# Nacos 注册中心（微服务架构需要）
NACOS_SERVER_ADDR=192.168.148.1:8848
NACOS_NAMESPACE=8fa004fa-993a-4cf7-868c-0e1292ccfb4b
NACOS_GROUP=NOTEPARTNER_GROUP

# 日志级别
LOG_LEVEL=info
```

> 管理后台（NotePartnerAdmin）API 地址在 `src/api/serviceUtils.ts` 中配置。

---

## 项目结构

```
NotePartner/
├── NotePartnerFrontend/          # 用户前端 (React 18 + CRA + TypeScript)
│   ├── src/
│   │   ├── api/                  # RTK Query API 定义 (17 个文件)
│   │   ├── components/           # React 组件
│   │   │   ├── ai/               # AI 摘要、润色、标签推荐组件
│   │   │   ├── editor/           # TipTap + Yjs 协作编辑器
│   │   │   ├── knowledge/        # 知识图谱组件 (react-force-graph-2d)
│   │   │   ├── notes/            # 笔记 CRUD、版本历史、模板
│   │   │   ├── templates/        # 模板选择器组件
│   │   │   └── navbar/           # 导航栏、视图切换
│   │   ├── contexts/             # React Context (Toast、搜索等)
│   │   ├── hooks/                # 自定义 Hooks (useYjsCollaboration 等)
│   │   ├── pages/                # 页面组件 (MainLayout、KnowledgeGraphPage 等)
│   │   ├── redux/                # Redux 状态管理 (searchSlice 等)
│   │   ├── i18n/                 # 国际化 (中文)
│   │   └── utility/              # 工具函数
│   ├── service-worker.ts         # PWA Service Worker (Workbox)
│   ├── .env                      # 环境变量配置
│   └── package.json
│
├── NotePartnerAdmin/             # 管理后台 (React 19 + Vite 8 + TypeScript)
│   ├── src/
│   │   ├── api/                  # API 调用 (12 个文件)
│   │   ├── components/           # UI 组件 (DashboardLayout、ExportDialog 等)
│   │   ├── pages/                # 页面 (17 个)
│   │   │   ├── Dashboard.tsx     # 仪表盘 (实时刷新、自定义布局、数据导出)
│   │   │   ├── Users.tsx         # 用户管理
│   │   │   ├── Notes.tsx         # 笔记管理
│   │   │   ├── Labels.tsx        # 标签管理
│   │   │   ├── ContentReview.tsx # 内容审核
│   │   │   ├── AIConfig.tsx      # AI 配置
│   │   │   ├── AIUsageStats.tsx  # AI 用量统计
│   │   │   ├── Templates.tsx     # 模板管理
│   │   │   ├── Logs.tsx          # 操作日志
│   │   │   ├── Settings.tsx      # 系统设置
│   │   │   └── ...               # 登录、注册、个人中心等
│   │   └── utils/                # 工具函数
│   └── package.json
│
├── NotePartnerServer/            # 后端单体服务 (Spring Boot 3.2.5)
│   ├── src/main/java/com/notepartner/
│   │   ├── configuration/        # 配置类 (WebSocket、Security、Redis 等)
│   │   ├── controllers/          # REST 控制器 (13 个)
│   │   ├── dto/                  # 数据传输对象 (23 个)
│   │   ├── entities/             # JPA 实体 (16 个)
│   │   ├── repositories/         # 数据访问层 (18 个)
│   │   ├── services/             # 业务逻辑层 (13 个)
│   │   ├── exceptions/           # 全局异常处理 (28 个)
│   │   └── utility/              # 工具类
│   └── pom.xml
│
├── NotePartnerCloud/             # 微服务架构版本 (Spring Cloud 2023.0.1)
│   ├── notepartner-common/       # 公共模块
│   ├── notepartner-gateway/      # API 网关 (Spring Cloud Gateway)
│   ├── notepartner-auth-service/ # 认证服务
│   ├── notepartner-user-service/ # 用户服务
│   ├── notepartner-note-service/ # 笔记服务
│   ├── notepartner-label-service/# 标签服务
│   ├── notepartner-admin-service/# 管理服务
│   ├── notepartner-ai-service/   # AI 服务
│   ├── notepartner-file-service/ # 文件服务
│   ├── notepartner-collaboration-service/ # 实时协作服务 (Node.js + Yjs)
│   └── sentinel-configs/         # Sentinel 流控规则
│
├── sql/                          # 数据库脚本
│   ├── notepartner_schema.sql    # 表结构
│   └── notepartner_sample_data.sql # 示例数据
│
├── diagrams/                     # 系统架构图 (Excalidraw)
│   ├── 01-系统架构图.excalidraw
│   ├── 02-逻辑视图-组件图.excalidraw
│   └── ...                       # 共 10 张架构图
│
└── 作业提交/                      # 项目文档
```

---

## API 端点概览

### 认证相关
```
POST   /api/v1/auth/signup            # 用户注册
POST   /api/v1/auth/login             # 用户登录
POST   /api/v1/auth/refresh-token     # 刷新 Token
DELETE /api/v1/auth/logout             # 退出登录
GET    /api/v1/auth/validate           # 验证 Token 有效性
POST   /api/v1/auth/forgot             # 忘记密码（发送验证码）
POST   /api/v1/auth/verify-otp         # 验证码校验
POST   /api/v1/auth/reset-password     # 重置密码
POST   /api/v1/auth/send-register-code # 发送注册验证码
PUT    /api/v1/auth/profile            # 更新个人信息
```

### 笔记相关
```
POST   /api/v1/note/create             # 创建笔记
GET    /api/v1/note/all                # 获取笔记列表（分页）
GET    /api/v1/note/get?noteId=        # 获取笔记详情
PUT    /api/v1/note/update             # 更新笔记
PUT    /api/v1/note/update/pin         # 置顶/取消置顶
PUT    /api/v1/note/update/color       # 更新颜色
PUT    /api/v1/note/archive            # 归档笔记
PUT    /api/v1/note/unarchive          # 取消归档
PUT    /api/v1/note/trash              # 移入回收站
PUT    /api/v1/note/restore            # 恢复笔记
DELETE /api/v1/note/delete              # 永久删除
POST   /api/v1/note/add/label          # 添加标签
DELETE /api/v1/note/delete/label        # 移除标签
GET    /api/v1/note/get/trash           # 回收站列表
GET    /api/v1/note/get/archive         # 归档列表
GET    /api/v1/note/get/reminder        # 提醒列表
```

### AI 相关
```
POST   /api/v1/ai/summary              # 生成摘要
POST   /api/v1/ai/assistant/polish     # 内容润色
POST   /api/v1/ai/assistant/expand     # 内容扩写
POST   /api/v1/ai/assistant/condense   # 内容精简
POST   /api/v1/ai/assistant/translate  # 内容翻译
POST   /api/v1/ai/suggest-tags         # 标签推荐
```

### 版本历史
```
GET    /api/v1/versions/note/{noteId}  # 获取笔记版本列表
POST   /api/v1/versions/rollback       # 回滚到指定版本
```

### 模板
```
GET    /api/v1/templates               # 获取模板列表
POST   /api/v1/templates               # 创建自定义模板
```

### 知识图谱
```
GET    /api/v1/note/graph              # 获取知识图谱数据
```

### 管理后台
```
GET    /api/v1/admin/dashboard         # 仪表盘统计数据
GET    /api/v1/admin/users             # 用户列表
PUT    /api/v1/admin/users/{id}/role   # 修改用户角色
PUT    /api/v1/admin/users/{id}/status # 启用/禁用用户
```

### WebSocket 端点 (STOMP)
```
/ws                                    # STOMP 连接端点
/app/note/{noteId}/edit                # 发送编辑操作
/topic/note/{noteId}                   # 接收编辑广播
/topic/note/{noteId}/presence          # 在线状态
/topic/note/{noteId}/cursors           # 光标位置
```

完整 API 文档：启动后端后访问 `http://localhost:8080/swagger-ui.html`

---

## 关键 PR 与里程碑

| 功能模块 | 说明 | 状态 |
|----------|------|------|
| 笔记 CRUD + 分页 | 创建、编辑、归档、回收站、置顶、颜色、分页加载 | ✅ 已完成 |
| 标签系统 | 多标签管理、按标签筛选、标签 CRUD | ✅ 已完成 |
| 协作者管理 | 添加/移除协作者、权限控制（创建者/编辑者/只读者）、实时同步 | ✅ 已完成 |
| 实时协作编辑 | Yjs CRDT + TipTap 富文本编辑器、多人光标可见 | ✅ 已完成 |
| 版本历史与回滚 | 自动保存版本快照、版本对比、一键回滚 | ✅ 已完成 |
| 知识图谱 | react-force-graph-2d 力导向图可视化、笔记/标签关联 | ✅ 已完成 |
| 笔记模板库 | 7 个预置模板、自定义模板、分类筛选、关键词搜索 | ✅ 已完成 |
| AI 智能辅助 | 摘要、润色、扩写、精简、翻译、标签推荐 (Spring AI + DeepSeek) | ✅ 已完成 |
| PWA 离线支持 | Service Worker (Workbox)、IndexedDB 本地持久化 | ✅ 已完成 |
| 管理后台 | 仪表盘、用户/笔记/标签/模板/内容审核/AI配置/日志/系统设置 | ✅ 已完成 |
| 统一错误处理 | Toast 通知系统、错误日志收集、ErrorBoundary、GlobalErrorHandler | ✅ 已完成 |
| 视图切换 | 网格/列表视图切换（Material Design 3 风格） | ✅ 已完成 |
| 微服务架构 | Spring Cloud + Nacos + Sentinel，9 个微服务 | ✅ 已完成 |

---

## 部署指南

### 生产环境部署

#### 后端服务（单体架构）

```bash
# 构建生产包
cd NotePartnerServer
./mvnw clean package -DskipTests

# 运行 JAR
java -jar target/NotePartner-0.0.1-SNAPSHOT.jar \
  --spring.profiles.active=prod \
  --DB_URL=jdbc:mysql://prod-db:3306/notepartner \
  --DB_USERNAME=prod_user \
  --DB_PASSWORD=prod_password \
  --JWT_SECRET=your-production-secret-key
```

#### 协作服务

```bash
cd NotePartnerCloud/notepartner-collaboration-service

# 设置生产环境变量
export NODE_ENV=production
export PORT=8082
export REDIS_HOST=prod-redis
export REDIS_PORT=6379
export JWT_SECRET=your-production-secret-key
export NOTE_SERVICE_URL=http://note-service:8083

# 启动服务
npm start

# 或使用 PM2 进程管理
pm2 start server.js --name notepartner-collab
```

#### 前端构建

```bash
# 用户前端
cd NotePartnerFrontend
npm run build
# 输出目录: build/

# 管理后台
cd NotePartnerAdmin
npm run build
# 输出目录: dist/
```

#### Docker 部署（推荐）

创建 `docker-compose.yml`：

```yaml
version: '3.8'

services:
  mysql:
    image: mysql:8.0
    environment:
      MYSQL_ROOT_PASSWORD: root_password
      MYSQL_DATABASE: notepartner
    volumes:
      - mysql_data:/var/lib/mysql
      - ./sql/notepartner_schema.sql:/docker-entrypoint-initdb.d/schema.sql
    ports:
      - "3306:3306"

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data

  backend:
    build: ./NotePartnerServer
    environment:
      DB_URL: jdbc:mysql://mysql:3306/notepartner
      DB_USERNAME: root
      DB_PASSWORD: root_password
      REDIS_HOST: redis
      JWT_SECRET: your-secret-key
    ports:
      - "8080:8080"
    depends_on:
      - mysql
      - redis

  collaboration:
    build: ./NotePartnerCloud/notepartner-collaboration-service
    environment:
      PORT: 8082
      REDIS_HOST: redis
      JWT_SECRET: your-secret-key
      NOTE_SERVICE_URL: http://backend:8080
    ports:
      - "8082:8082"
    depends_on:
      - redis
      - backend

  frontend:
    build: ./NotePartnerFrontend
    ports:
      - "3000:80"
    depends_on:
      - backend
      - collaboration

volumes:
  mysql_data:
  redis_data:
```

启动服务：

```bash
docker-compose up -d
```

---

## 测试

### 后端测试

```bash
cd NotePartnerServer

# 运行所有测试
./mvnw test

# 运行特定测试类
./mvnw test -Dtest=NoteServiceTest

# 生成测试覆盖率报告
./mvnw test jacoco:report
# 报告位置: target/site/jacoco/index.html
```

### 前端测试

```bash
cd NotePartnerFrontend

# 运行测试
npm test

# 运行测试并生成覆盖率报告
npm test -- --coverage

# 运行 E2E 测试（如已配置）
npm run test:e2e
```

---

## 常见问题

### 1. 协作编辑无法连接

**问题**：前端显示"未连接"状态

**解决方案**：
- 检查协作服务是否启动：`lsof -i :8082`
- 确认 `.env` 文件中 `JWT_SECRET` 与后端一致
- 检查 Redis 是否运行：`redis-cli ping`
- 查看浏览器控制台 WebSocket 错误信息

### 2. 笔记内容重复

**问题**：新协作者加入时内容重复

**原因**：客户端在 IndexedDB/WebSocket 同步完成前就初始化了内容

**解决方案**：
- 已修复：前端添加了 `idbSynced` 和 `wsSynced` 状态控制
- 协作服务会从数据库加载初始内容（如果 Redis 为空）
- 清理损坏的 Yjs 文档：`redis-cli FLUSHDB`（谨慎使用）

### 3. AI 功能无法使用

**问题**：AI 摘要、润色等功能无响应

**解决方案**：
- 检查 `AI_API_KEY` 是否配置正确
- 确认 DeepSeek API 额度充足
- 查看后端日志：`tail -f logs/notepartner.log`
- 测试 API 连通性：`curl https://api.deepseek.com/v1/models`

### 4. 数据库连接失败

**问题**：后端启动时数据库连接超时

**解决方案**：
- 确认 MySQL 服务运行：`systemctl status mysql`
- 检查数据库是否存在：`mysql -u root -p -e "SHOW DATABASES;"`
- 验证连接参数：`DB_URL` 格式是否正确
- 检查防火墙：`ufw status` 或 `firewall-cmd --list-all`

### 5. 前端构建失败

**问题**：`npm run build` 报错

**解决方案**：
```bash
# 清理缓存和依赖
rm -rf node_modules package-lock.json
npm cache clean --force
npm install

# 增加 Node.js 内存限制
export NODE_OPTIONS="--max-old-space-size=4096"
npm run build
```

---

## 性能优化建议

### 数据库优化

1. **索引优化**
   - 为常用查询字段添加索引（user_id, created_at, status）
   - 定期分析慢查询：`EXPLAIN ANALYZE SELECT ...`

2. **连接池配置**
   ```properties
   spring.datasource.hikari.maximum-pool-size=20
   spring.datasource.hikari.minimum-idle=5
   spring.datasource.hikari.idle-timeout=300000
   ```

3. **查询优化**
   - 使用分页查询避免大数据集
   - 启用二级缓存（Redis + Caffeine）

### 缓存策略

1. **Redis 缓存**
   - 用户会话信息
   - 笔记列表缓存（5 分钟）
   - 标签统计数据

2. **Caffeine 本地缓存**
   - 系统配置
   - 模板数据
   - 用户权限信息

### 前端优化

1. **代码分割**
   - 使用 React.lazy() 懒加载组件
   - 路由级别代码分割

2. **资源优化**
   - 启用 Gzip 压缩
   - 图片使用 WebP 格式
   - 启用浏览器缓存

3. **PWA 优化**
   - 合理配置 Service Worker 缓存策略
   - 定期清理过期缓存

---

## 安全特性

### 认证与授权

1. **JWT Token**
   - Access Token（30 分钟有效）
   - Refresh Token（7 天有效）
   - Token 黑名单机制

2. **权限控制**
   - 基于角色的访问控制（RBAC）
   - 笔记级别权限（创建者/编辑者/只读者）
   - API 接口权限校验

3. **协作安全**
   - WebSocket 连接 JWT 验证
   - 编辑权限实时校验
   - 协作者身份认证

### 数据安全

1. **传输安全**
   - HTTPS 强制（生产环境）
   - WebSocket Secure (WSS)
   - API 请求签名

2. **存储安全**
   - 密码 BCrypt 加密
   - 敏感数据脱敏
   - SQL 注入防护（JPA）

3. **审计日志**
   - 用户登录日志
   - 关键操作日志
   - 异常访问日志

### 安全建议

1. **生产环境配置**
   ```properties
   # 修改默认密钥
   JWT_SECRET=your-strong-random-secret-at-least-64-chars
   
   # 启用 HTTPS
   server.ssl.enabled=true
   server.ssl.key-store=classpath:keystore.p12
   
   # 限制 CORS
   cors.origin.urls=https://yourdomain.com
   ```

2. **定期维护**
   - 定期更新依赖版本
   - 监控异常登录
   - 备份数据库和 Redis

---

## 当前限制

1. **单体部署**：NotePartnerServer 为单实例部署，NotePartnerCloud 微服务版本可用于集群场景
2. **文件存储**：使用本地文件系统，生产环境建议接入 OSS
3. **AI 配额**：DeepSeek API 有调用频率限制，高并发场景可能触发限流
4. **移动端**：暂无原生移动端应用，仅支持 PWA
5. **国际化**：目前仅支持中文
6. **实时协作**：基于 Yjs CRDT 算法，极端并发场景下可能出现短暂不一致

---

## 后续计划

### 短期
- [ ] 富文本编辑器增强（表格、代码块高亮、数学公式）
- [ ] 文件附件支持（图片拖拽上传、PDF 预览）
- [ ] 笔记分享链接功能
- [ ] 英文国际化支持

### 中期
- [ ] 对象存储集成（阿里云 OSS / 腾讯云 COS）
- [ ] 端到端加密
- [ ] 笔记导入/导出（Markdown、PDF、Word）
- [ ] 微信小程序客户端

### 长期
- [ ] 插件系统
- [ ] AI 对话式笔记
- [ ] 多租户支持

---

## 贡献指南

欢迎贡献代码！请遵循以下流程：

1. Fork 本仓库
2. 创建特性分支：`git checkout -b feature/amazing-feature`
3. 提交更改：`git commit -m 'feat: add amazing feature'`
4. 推送分支：`git push origin feature/amazing-feature`
5. 提交 Pull Request

### 提交规范

使用 [Conventional Commits](https://www.conventionalcommits.org/) 规范：

```
feat: 新功能
fix: 修复 bug
docs: 文档更新
style: 代码格式调整
refactor: 重构
test: 测试相关
chore: 构建/工具相关
```

---

## 开源协议

本项目基于 [MIT License](LICENSE) 开源。

---

## 致谢

- [Spring Boot](https://spring.io/projects/spring-boot) - 后端框架
- [Spring Cloud](https://spring.io/projects/spring-cloud) - 微服务框架
- [React](https://react.dev/) - 前端框架
- [Material-UI](https://mui.com/) - UI 组件库
- [TipTap](https://tiptap.dev/) - 富文本编辑器
- [Yjs](https://yjs.dev/) - CRDT 实时协作
- [DeepSeek](https://deepseek.com/) - AI 服务
- [react-force-graph-2d](https://github.com/vasturiano/react-force-graph-2d) - 知识图谱可视化
- [Recharts](https://recharts.org/) - 图表库
- [Workbox](https://developer.chrome.com/docs/workbox/) - PWA 工具库

---

<div align="center">

**如果这个项目对你有帮助，请给一个 Star 支持一下！**

</div>
