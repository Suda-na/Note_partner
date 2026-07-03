package com.notepartner.common.config;

import javax.sql.DataSource;

import io.seata.rm.datasource.DataSourceProxy;
import org.springframework.beans.BeansException;
import org.springframework.beans.factory.config.BeanPostProcessor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnClass;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Seata AT 模式数据源代理配置
 *
 * AT 模式通过拦截业务 SQL 自动生成 undo_log 实现分布式事务，
 * 必须使用 DataSourceProxy 包装原始 DataSource，Seata 才能拦截到 SQL。
 *
 * 使用 BeanPostProcessor 在 DataSource 初始化完成后进行代理，
 * 确保 JPA/Hibernate 最终注入的是代理数据源。
 */
@Configuration
@ConditionalOnClass(DataSourceProxy.class)
public class SeataDataSourceConfig {

    @Bean
    public BeanPostProcessor seataDataSourceBeanPostProcessor() {
        return new BeanPostProcessor() {
            @Override
            public Object postProcessAfterInitialization(Object bean, String beanName) throws BeansException {
                if (bean instanceof DataSource && !(bean instanceof DataSourceProxy)) {
                    return new DataSourceProxy((DataSource) bean);
                }
                return bean;
            }
        };
    }
}
