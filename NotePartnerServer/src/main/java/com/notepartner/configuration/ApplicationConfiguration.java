package com.notepartner.configuration;

import org.modelmapper.ModelMapper;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.AuthenticationProvider;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

import com.notepartner.configuration.CachedUserDetailsService;

@Configuration
public class ApplicationConfiguration {

	private final CachedUserDetailsService cachedUserDetailsService;

	public ApplicationConfiguration(CachedUserDetailsService cachedUserDetailsService) {
		this.cachedUserDetailsService = cachedUserDetailsService;
	}

	@Bean
	UserDetailsService userDetailsService() {
		// 使用带缓存的 UserDetailsService，避免每次认证都查询数据库
		return cachedUserDetailsService;
	}

	@Bean
	BCryptPasswordEncoder passwordEncoder() {
		return new BCryptPasswordEncoder();
	}

	@Bean
	public AuthenticationManager authenticationManager(AuthenticationConfiguration config) throws Exception {
		return config.getAuthenticationManager();
	}

	@Bean
	AuthenticationProvider authenticationProvider() {
		DaoAuthenticationProvider authProvider = new DaoAuthenticationProvider();

		authProvider.setUserDetailsService(userDetailsService());
		authProvider.setPasswordEncoder(passwordEncoder());

		return authProvider;
	}

	@Bean
	ModelMapper modelMapperProvider() {
		return new ModelMapper();
	}

}
