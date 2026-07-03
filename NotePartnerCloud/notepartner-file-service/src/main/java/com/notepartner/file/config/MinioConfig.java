package com.notepartner.file.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import io.minio.MinioClient;
import lombok.extern.slf4j.Slf4j;

@Slf4j
@Configuration
public class MinioConfig {

    @Value("${minio.endpoint:http://127.0.0.1:9000}")
    private String endpoint;

    @Value("${minio.access-key:myname}")
    private String accessKey;

    @Value("${minio.secret-key:mypassword}")
    private String secretKey;

    @Value("${minio.bucket:mybucket}")
    private String bucket;

    @Bean
    public MinioClient minioClient() {
        log.info("初始化MinIO客户端: endpoint={}, bucket={}", endpoint, bucket);
        return MinioClient.builder()
                .endpoint(endpoint)
                .credentials(accessKey, secretKey)
                .build();
    }
}
