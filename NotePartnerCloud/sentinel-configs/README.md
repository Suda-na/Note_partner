# Sentinel规则配置文件模板

## 📋 配置文件概述

本目录包含NotePartner微服务项目所有服务的Sentinel流控和熔断降级规则配置文件模板。

**重要说明**：每个微服务需要**两个**配置文件：
1. **流控规则文件** (`*-flow-rules.json`) - 用于限制请求速率
2. **熔断降级规则文件** (`*-degrade-rules.json`) - 用于熔断故障服务

## 📁 配置文件清单

### 1. note-service（笔记服务）
- **流控规则**: `notepartner-note-service-flow-rules.json`
- **熔断降级**: `notepartner-note-service-degrade-rules.json`
- **资源数量**: 8个资源

### 2. user-service（用户服务）
- **流控规则**: `notepartner-user-service-flow-rules.json`
- **熔断降级**: `notepartner-user-service-degrade-rules.json`
- **资源数量**: 10个资源

### 3. admin-service（管理服务）
- **流控规则**: `notepartner-admin-service-flow-rules.json`
- **熔断降级**: `notepartner-admin-service-degrade-rules.json`
- **资源数量**: 5个资源

### 4. label-service（标签服务）
- **流控规则**: `notepartner-label-service-flow-rules.json`
- **熔断降级**: `notepartner-label-service-degrade-rules.json`
- **资源数量**: 4个资源

### 5. ai-service（AI服务）
- **流控规则**: `notepartner-ai-service-flow-rules.json`
- **熔断降级**: `notepartner-ai-service-degrade-rules.json`
- **资源数量**: 3个资源

### 6. auth-service（认证服务）
- **流控规则**: `notepartner-auth-service-flow-rules.json`
- **熔断降级**: `notepartner-auth-service-degrade-rules.json`
- **资源数量**: 14个资源

### 7. file-service（文件服务）
- **流控规则**: `notepartner-file-service-flow-rules.json`
- **熔断降级**: `notepartner-file-service-degrade-rules.json`
- **资源数量**: 4个资源

### 8. gateway（网关）
- **流控规则**: `gateway-flow-rules.json`
- **熔断降级**: `gateway-degrade-rules.json`
- **资源数量**: 7个服务路由

## 🚀 配置步骤

### 步骤1：准备Nacos配置
1. 登录Nacos控制台 (http://localhost:8848/nacos)
2. 选择命名空间: `NotePartner` (ID: `8fa004fa-993a-4cf7-868c-0e1292ccfb4b`)
3. 确认分组: `NOTEPARTNER_GROUP`

### 步骤2：上传配置文件
对于每个服务，需要上传两个配置文件：

#### 上传流程（以note-service为例）：
1. 点击 **配置管理 → 配置列表**
2. 点击 **+** 按钮创建配置
3. 填写配置信息：
   - **Data ID**: `notepartner-note-service-flow-rules.json`
   - **Group**: `NOTEPARTNER_GROUP`
   - **配置格式**: `JSON`
   - **配置内容**: 复制 `notepartner-note-service-flow-rules.json` 文件内容
4. 点击 **发布**
5. 重复步骤2-4，创建 `notepartner-note-service-degrade-rules.json`

### 步骤3：验证配置
1. 启动对应服务
2. 访问Sentinel控制台 (http://localhost:8090)
3. 查看流控规则和降级规则是否生效

## ⚙️ 配置说明

### 流控规则字段说明
| 字段 | 说明 | 取值范围 |
|------|------|----------|
| `resource` | 资源名（对应@SentinelResource注解） | - |
| `limitApp` | 限制应用 | "default" 或 应用名 |
| `grade` | 限流类型 | 0: 线程数, 1: QPS |
| `count` | 阈值 | >0 |
| `strategy` | 流控模式 | 0: 直接, 1: 关联, 2: 链路 |
| `controlBehavior` | 流控效果 | 0: 快速失败, 1: Warm Up, 2: 排队等待 |
| `burst` | 突发容量 | >0 |

### 熔断降级规则字段说明
| 字段 | 说明 | 取值范围 |
|------|------|----------|
| `resource` | 资源名 | - |
| `grade` | 熔断策略 | 0: 慢调用比例, 1: 异常比例, 2: 异常数 |
| `count` | 阈值 | >0 |
| `slowRatioThreshold` | 慢调用比例阈值 | 0.0-1.0 |
| `timeWindow` | 熔断时长（秒） | >0 |
| `minRequestAmount` | 最小请求数 | >0 |
| `statIntervalMs` | 统计时长（毫秒） | >0 |

### 网关限流规则字段说明
| 字段 | 说明 | 取值范围 |
|------|------|----------|
| `resource` | 服务名或路由ID | - |
| `resourceMode` | 资源模式 | 0: 全局, 1: 路由 |
| `grade` | 限流类型 | 0: 线程数, 1: QPS |
| `count` | 阈值 | >0 |
| `burst` | 突发容量 | >0 |

## 📊 配置统计

| 服务 | 流控规则文件 | 熔断降级文件 | 资源数量 |
|------|-------------|-------------|----------|
| note-service | ✅ | ✅ | 8 |
| user-service | ✅ | ✅ | 10 |
| admin-service | ✅ | ✅ | 5 |
| label-service | ✅ | ✅ | 4 |
| ai-service | ✅ | ✅ | 3 |
| auth-service | ✅ | ✅ | 14 |
| file-service | ✅ | ✅ | 4 |
| gateway | ✅ | ✅ | 7 |
| **总计** | **8** | **8** | **55** |

## 🔧 动态修改规则

### 方法1：通过Nacos控制台
1. 登录Nacos控制台
2. 找到对应的规则文件
3. 点击 **编辑**
4. 修改JSON内容
5. 点击 **发布**
6. 规则自动生效（无需重启服务）

### 方法2：通过Sentinel控制台
1. 登录Sentinel控制台
2. 点击左侧菜单 **流控规则** 或 **降级规则**
3. 找到对应规则
4. 点击 **编辑**
5. 修改参数
6. 点击 **保存**
7. 规则自动同步到Nacos

## 🧪 测试验证

### 流控规则测试
```bash
# 快速调用接口（超过QPS阈值）
for i in {1..20}; do
  curl -s -w "%{http_code}\n" -o /dev/null \
    http://localhost:9000/api/note/list \
    -H "Authorization: Bearer <token>"
done
```

### 熔断降级测试
```java
// 模拟慢调用
@GetMapping("/test/slow")
@SentinelResource(value = "slowApi", blockHandler = "slowBlockHandler")
public String slowApi() {
    try {
        Thread.sleep(600); // 模拟600ms慢调用
    } catch (InterruptedException e) {
        Thread.currentThread().interrupt();
    }
    return "success";
}
```

## ⚠️ 注意事项

1. **文件命名规范**：必须严格按照 `{spring.application.name}-flow-rules.json` 格式命名
2. **分组一致性**：所有配置文件必须使用 `NOTEPARTNER_GROUP` 分组
3. **命名空间**：必须选择 `NotePartner` 命名空间
4. **JSON格式**：必须是有效的JSON数组格式
5. **资源名匹配**：配置文件中的资源名必须与代码中 `@SentinelResource` 注解的value完全一致

## 📚 相关文档

- [Sentinel规则配置保姆级操作指南.md](../Sentinel规则配置保姆级操作指南.md)
- [Sentinel官方文档](https://sentinelguard.io/zh-cn/docs/introduction.html)
- [Spring Cloud Alibaba Sentinel文档](https://spring-cloud-alibaba-group.github.io/github-pages/greenwich/spring-cloud-alibaba.html)

---

> **文档版本**: v1.0  
> **最后更新**: 2026-06-25  
> **维护者**: NotePartner开发团队