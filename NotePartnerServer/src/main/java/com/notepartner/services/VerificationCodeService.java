package com.notepartner.services;

import java.util.concurrent.TimeUnit;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import lombok.extern.slf4j.Slf4j;

@Service
@Slf4j
public class VerificationCodeService {

    @Value("${verification.code.expire-minutes:5}")
    private long expireMinutes;

    private final StringRedisTemplate redisTemplate;
    private final EmailService emailService;

    public VerificationCodeService(StringRedisTemplate redisTemplate, EmailService emailService) {
        this.redisTemplate = redisTemplate;
        this.emailService = emailService;
    }

    /**
     * 生成6位数字验证码
     */
    private String generateCode() {
        return String.format("%06d", (int) (Math.random() * 1000000));
    }

    /**
     * Redis key 格式：verify:register:email 或 verify:password:email
     */
    private String buildKey(String type, String email) {
        return "verify:" + type + ":" + email;
    }

    /**
     * 发送注册验证码
     * @param email 目标邮箱
     * @return 是否发送成功
     */
    public boolean sendRegisterCode(String email) {
        // 检查是否已有未过期验证码（防止频繁发送）
        String existingCode = redisTemplate.opsForValue().get(buildKey("register", email));
        if (existingCode != null) {
            Long ttl = redisTemplate.getExpire(buildKey("register", email), TimeUnit.SECONDS);
            if (ttl != null && ttl > 60) {
                log.warn("注册验证码发送过于频繁: email={}, 原验证码仍有{}秒有效期", email, ttl);
                return false; // 未满60秒不允许重复发送
            }
        }

        String code = generateCode();
        String key = buildKey("register", email);
        redisTemplate.opsForValue().set(key, code, expireMinutes, TimeUnit.MINUTES);
        log.info("注册验证码已生成: email={}, code={}", email, code);
        return emailService.sendVerificationCode(email, code, "注册");
    }

    /**
     * 发送修改密码验证码
     * @param email 目标邮箱
     * @return 是否发送成功
     */
    public boolean sendPasswordCode(String email) {
        String existingCode = redisTemplate.opsForValue().get(buildKey("password", email));
        if (existingCode != null) {
            Long ttl = redisTemplate.getExpire(buildKey("password", email), TimeUnit.SECONDS);
            if (ttl != null && ttl > 60) {
                log.warn("密码验证码发送过于频繁: email={}, 原验证码仍有{}秒有效期", email, ttl);
                return false;
            }
        }

        String code = generateCode();
        String key = buildKey("password", email);
        redisTemplate.opsForValue().set(key, code, expireMinutes, TimeUnit.MINUTES);
        log.info("密码验证码已生成: email={}, code={}", email, code);
        return emailService.sendVerificationCode(email, code, "修改密码");
    }

    /**
     * 校验注册验证码
     * @param email 邮箱
     * @param code 用户输入的验证码
     * @return 是否匹配
     */
    public boolean verifyRegisterCode(String email, String code) {
        return verifyCode("register", email, code);
    }

    /**
     * 校验修改密码验证码
     * @param email 邮箱
     * @param code 用户输入的验证码
     * @return 是否匹配
     */
    public boolean verifyPasswordCode(String email, String code) {
        return verifyCode("password", email, code);
    }

    /**
     * 发送忘记密码验证码（未登录场景）
     * @param email 目标邮箱
     * @return 是否发送成功
     */
    public boolean sendForgotPasswordCode(String email) {
        String existingCode = redisTemplate.opsForValue().get(buildKey("forgot", email));
        if (existingCode != null) {
            Long ttl = redisTemplate.getExpire(buildKey("forgot", email), TimeUnit.SECONDS);
            if (ttl != null && ttl > 60) {
                log.warn("忘记密码验证码发送过于频繁: email={}, 原验证码仍有{}秒有效期", email, ttl);
                return false;
            }
        }

        String code = generateCode();
        String key = buildKey("forgot", email);
        redisTemplate.opsForValue().set(key, code, expireMinutes, TimeUnit.MINUTES);
        log.info("忘记密码验证码已生成: email={}", email);
        return emailService.sendVerificationCode(email, code, "找回密码");
    }

    /**
     * 校验忘记密码验证码
     * @param email 邮箱
     * @param code 用户输入的验证码
     * @return 是否匹配
     */
    public boolean verifyForgotPasswordCode(String email, String code) {
        return verifyCode("forgot", email, code);
    }

    private boolean verifyCode(String type, String email, String code) {
        String key = buildKey(type, email);
        String storedCode = redisTemplate.opsForValue().get(key);
        if (storedCode == null) {
            log.warn("验证码不存在或已过期: type={}, email={}", type, email);
            return false;
        }
        if (!storedCode.equals(code)) {
            log.warn("验证码不匹配: type={}, email={}, input={}, stored={}", type, email, code, storedCode);
            return false;
        }
        // 验证成功后删除验证码，防止重复使用
        redisTemplate.delete(key);
        log.info("验证码校验成功: type={}, email={}", type, email);
        return true;
    }
}
