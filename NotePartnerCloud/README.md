# NotePartner Cloud 微服务架构

## 项目概述

NotePartner是一个基于Spring Cloud微服务架构的协作式笔记管理系统。

## 技术栈

| 技术 | 版本 | 说明 |
|------|------|------|
| Spring Boot | 3.2.5 | 基础框架 |
| Spring Cloud | 2023.0.1 | 微服务框架 |
| Spring Cloud Alibaba | 2023.0.1.0 | 阿里巴巴微服务组件 |
| Nacos | 2.3.x | 服务注册与配置中心 |
| Spring Cloud Gateway | - | API网关 |
| MyBatis Plus | 3.5.5 | ORM框架 |
| MySQL | 8.0+ | 关系型数据库 |
| Redis | 7.0+ | 缓存数据库 |
| Sa-Token | 1.37.0 | 权限认证 |
| Knife4j | 4.4.0 | 接口文档 |

## 模块说明

```
notepartner-cloud-parent (父工程)
├── notepartner-common        # 公共模块（工具类、通用配置）
├── notepartner-gateway       # API网关服务
├── notepartner-auth-service  # 认证服务
├── notepartner-user-service  # 用户服务
├── notepartner-note-service  # 笔记服务
├── notepartner-label-service # 标签服务
├── notepartner-admin-service # 管理服务
├── notepartner-ai-service    # AI服务
└── notepartner-file-service  # 文件服务
```

## 环境要求

- JDK 17+
- Maven 3.8+
- MySQL 8.0+
- Redis 7.0+
- Nacos 2.3.x

## 快速开始

### 1. 启动基础设施

```bash
# 启动MySQL
docker run -d --name mysql -p 3306:3306 -e MYSQL_ROOT_PASSWORD=root mysql:8.0

# 启动Redis
docker run -d --name redis -p 6379:6379 redis:7.0

# 启动Nacos
docker run -d --name nacos -p 8848:8848 -e MODE=standalone nacos/nacos-server:v2.3.0
```

### 2. 初始化数据库

```bash
mysql -u root -proot < sql/init_all.sql
```

### 3. 编译项目

```bash
cd NotePartnerCloud
mvn clean install -DskipTests
```

### 4. 启动服务

```bash
# 启动网关
cd notepartner-gateway
mvn spring-boot:run

# 启动认证服务
cd notepartner-auth-service
mvn spring-boot:run

# 启动其他服务...
```

## 服务端口

| 服务 | 端口 |
|------|------|
| Gateway | 8080 |
| Auth Service | 8081 |
| User Service | 8082 |
| Note Service | 8083 |
| Label Service | 8084 |
| Admin Service | 8085 |
| AI Service | 8086 |
| File Service | 8087 |

## 接口文档

启动服务后，访问以下地址查看接口文档：

- Gateway: http://localhost:8080/doc.html
- Auth Service: http://localhost:8081/doc.html

## 环境变量

| 变量名 | 默认值 | 说明 |
|--------|--------|------|
| NACOS_SERVER_ADDR | 127.0.0.1:8848 | Nacos地址 |
| NACOS_NAMESPACE | - | Nacos命名空间 |
| MYSQL_HOST | 127.0.0.1 | MySQL地址 |
| MYSQL_PORT | 3306 | MySQL端口 |
| MYSQL_DB | notepartner | 数据库名 |
| MYSQL_USER | root | MySQL用户名 |
| MYSQL_PASSWORD | root | MySQL密码 |
| REDIS_HOST | 127.0.0.1 | Redis地址 |
| REDIS_PORT | 6379 | Redis端口 |
| REDIS_PASSWORD | - | Redis密码 |

## 版本对应关系

| Spring Boot | Spring Cloud | Spring Cloud Alibaba |
|-------------|--------------|----------------------|
| 3.0.x | 2022.0.x | 2022.0.0.0-RC2 |
| 3.2.x | 2023.0.x | 2023.0.0.0-RC2 |
| 3.2.5（本项目） | 2023.0.1 | 2023.0.1.0 |

> ⚠️ 版本必须严格对应，否则会报 `IncompatibleClassChangeError`

## 开发规范

1. **命名规范**
   - 包名：`com.notepartner.{模块名}`
   - 类名：大驼峰
   - 方法名：小驼峰
   - 常量：全大写下划线分隔

2. **接口规范**
   - RESTful风格
   - 统一响应格式 `R<T>`
   - 统一异常处理

3. **数据库规范**
   - 表名：下划线分隔
   - 字段名：下划线分隔
   - 主键：id，自增
   - 时间字段：created_at, updated_at

## 常见问题

### 1. 启动报错 IncompatibleClassChangeError

检查Spring Boot、Spring Cloud、Spring Cloud Alibaba版本是否对应。

### 2. Nacos连接失败

检查Nacos是否启动，端口是否正确。

### 3. 数据库连接失败

检查MySQL是否启动，用户名密码是否正确。

## 联系方式

- 邮箱：admin@notepartner.com
- GitHub：https://github.com/notepartner
