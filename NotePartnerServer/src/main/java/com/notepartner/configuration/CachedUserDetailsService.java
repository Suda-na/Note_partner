package com.notepartner.configuration;

import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

import com.notepartner.repositories.UserRepository;

/**
 * 带缓存的 UserDetailsService
 * 每次 JWT 认证时不再重复查询数据库，2 分钟 TTL 自动过期
 * 用户状态变更时主动清除缓存
 */
@Service("cachedUserDetailsService")
public class CachedUserDetailsService implements UserDetailsService {

    private final UserRepository userRepository;

    public CachedUserDetailsService(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Override
    @Cacheable(value = "userAuth", key = "#email", cacheManager = "cacheManager")
    public UserDetails loadUserByUsername(String email) throws UsernameNotFoundException {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new UsernameNotFoundException("User not found: " + email));
    }

    /**
     * 用户状态变更或密码修改时清除该用户缓存
     */
    @CacheEvict(value = "userAuth", key = "#email", cacheManager = "cacheManager")
    public void evictUserCache(String email) {
        // 空方法，仅用于清除缓存
    }

    /**
     * 清除所有用户认证缓存
     */
    @CacheEvict(value = "userAuth", allEntries = true, cacheManager = "cacheManager")
    public void evictAllUserCache() {
        // 空方法，仅用于清除缓存
    }
}
