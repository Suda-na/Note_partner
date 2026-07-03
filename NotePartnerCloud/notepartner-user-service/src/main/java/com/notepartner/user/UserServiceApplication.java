package com.notepartner.user;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cloud.client.discovery.EnableDiscoveryClient;
import org.springframework.cloud.openfeign.EnableFeignClients;
import org.springframework.data.jpa.repository.config.EnableJpaAuditing;
import org.springframework.data.jpa.repository.config.EnableJpaRepositories;

@SpringBootApplication(scanBasePackages = {"com.notepartner.user", "com.notepartner.common"})
@EnableDiscoveryClient
@EnableFeignClients(basePackages = "com.notepartner.user.feign")
@EnableJpaAuditing
@EnableJpaRepositories(basePackages = "com.notepartner.user.repository")
public class UserServiceApplication {
    public static void main(String[] args) {
        SpringApplication.run(UserServiceApplication.class, args);
        System.out.println("========== NotePartner User Service 启动成功 ==========");
    }
}