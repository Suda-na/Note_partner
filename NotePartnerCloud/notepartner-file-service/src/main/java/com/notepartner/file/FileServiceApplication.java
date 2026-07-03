package com.notepartner.file;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.autoconfigure.jdbc.DataSourceAutoConfiguration;
import org.springframework.cloud.client.discovery.EnableDiscoveryClient;
import org.springframework.cloud.openfeign.EnableFeignClients;

/**
 * 文件服务 - 使用MinIO对象存储，不使用数据库
 * 排除DataSourceAutoConfiguration：file-service不依赖数据库，
 * 避免Spring Boot自动尝试配置数据源
 */
@SpringBootApplication(
    scanBasePackages = {"com.notepartner.file", "com.notepartner.common"},
    exclude = {DataSourceAutoConfiguration.class}
)
@EnableDiscoveryClient
@EnableFeignClients(basePackages = "com.notepartner.file.feign")
public class FileServiceApplication {
    public static void main(String[] args) {
        SpringApplication.run(FileServiceApplication.class, args);
    }
}