package com.notepartner.note.config;

import io.seata.config.ConfigurationFactory;
import io.seata.core.context.RootContext;
import io.seata.rm.datasource.DataSourceProxy;
import jakarta.annotation.PostConstruct;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Configuration;

import javax.sql.DataSource;

/**
 * Seata 启动诊断配置
 *
 * 打印实际生效的 Seata 配置与数据源代理状态，便于排查
 * 分支注册超时、空响应解析异常等问题。
 */
@Slf4j
@Configuration
public class SeataDiagnosticsConfig {

    @Autowired
    private DataSource dataSource;

    @PostConstruct
    public void printSeataDiagnostics() {
        // 1. 确认数据源已被 Seata 代理
        boolean isProxy = dataSource instanceof DataSourceProxy;
        log.info("[Seata Diagnostic] DataSource class: {}, is DataSourceProxy: {}",
                dataSource.getClass().getName(), isProxy);

        // 2. 打印实际生效的 Seata 关键配置（含 Nacos 覆盖后的最终值）
        try {
            io.seata.config.Configuration config = ConfigurationFactory.getInstance();
            log.info("[Seata Diagnostic] transport.rpcRmRequestTimeout={}",
                    config.getInt("transport.rpcRmRequestTimeout", -1));
            log.info("[Seata Diagnostic] transport.rpcTmRequestTimeout={}",
                    config.getInt("transport.rpcTmRequestTimeout", -1));
            log.info("[Seata Diagnostic] transport.enableRmClientBatchSendRequest={}",
                    config.getBoolean("transport.enableRmClientBatchSendRequest", false));
            log.info("[Seata Diagnostic] client.tm.defaultGlobalTransactionTimeout={}",
                    config.getInt("client.tm.defaultGlobalTransactionTimeout", -1));
            log.info("[Seata Diagnostic] client.rm.asyncCommitBufferLimit={}",
                    config.getInt("client.rm.asyncCommitBufferLimit", -1));
            log.info("[Seata Diagnostic] transport.serialization={}",
                    config.getConfig("transport.serialization", "seata"));
        } catch (Exception ex) {
            log.warn("[Seata Diagnostic] 读取 Seata 运行时配置失败", ex);
        }

        // 3. 打印 XID 传播 Header 名称
        log.info("[Seata Diagnostic] RootContext.KEY_XID={}", RootContext.KEY_XID);
    }
}
