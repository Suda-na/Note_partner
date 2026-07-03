package com.notepartner.label;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cloud.client.discovery.EnableDiscoveryClient;
import org.springframework.cloud.openfeign.EnableFeignClients;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.data.jpa.repository.config.EnableJpaAuditing;
import org.springframework.data.jpa.repository.config.EnableJpaRepositories;

@SpringBootApplication(scanBasePackages = {"com.notepartner.label", "com.notepartner.common"})
@EnableDiscoveryClient
@EnableFeignClients(basePackages = "com.notepartner.label.feign")
@EnableJpaAuditing
@EnableJpaRepositories(basePackages = "com.notepartner.label.repository")
public class LabelServiceApplication {
    public static void main(String[] args) {
        SpringApplication.run(LabelServiceApplication.class, args);
    }
}