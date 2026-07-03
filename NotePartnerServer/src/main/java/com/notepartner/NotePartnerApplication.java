package com.notepartner;

import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.data.jpa.repository.config.EnableJpaAuditing;
import org.springframework.data.jpa.repository.config.EnableJpaRepositories;
import org.springframework.transaction.annotation.EnableTransactionManagement;

@SpringBootApplication
@EnableJpaAuditing
@EnableJpaRepositories(basePackages = "com.notepartner.repositories")
@EnableCaching
@EnableTransactionManagement
@Slf4j
public class NotePartnerApplication {

	public static void main(String[] args) {
		SpringApplication.run(NotePartnerApplication.class, args);
	}
}
