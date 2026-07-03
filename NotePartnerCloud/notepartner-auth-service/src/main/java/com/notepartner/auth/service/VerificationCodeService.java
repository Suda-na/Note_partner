package com.notepartner.auth.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.util.Random;
import java.util.concurrent.TimeUnit;

/**
 * 验证码服务
 * 使用Redis存储验证码，支持注册、修改密码、忘记密码三种场景
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class VerificationCodeService {

    private final StringRedisTemplate stringRedisTemplate;
    private final EmailService emailService;

    private final Random random = new Random();

    @Value("${verification.code.expire-minutes:5}")
    private int expireMinutes;

    @Value("${verification.code.cooldown-seconds:60}")
    private int cooldownSeconds;

    /**
     * 发送注册验证码
     */
    public void sendRegisterCode(String email) {
        String code = generateCode();
        String key = "verify:register:" + email;

        // 检查冷却时间
        if (Boolean.TRUE.equals(stringRedisTemplate.hasKey(key + ":cooldown"))) {
            throw new RuntimeException("验证码发送过于频繁，请稍后再试");
        }

        // 存储验证码
        stringRedisTemplate.opsForValue().set(key, code, expireMinutes, TimeUnit.MINUTES);
        // 设置冷却时间
        stringRedisTemplate.opsForValue().set(key + ":cooldown", "1", cooldownSeconds, TimeUnit.SECONDS);

        // 发送邮件
        emailService.sendVerificationEmail(email, "注册", code);
        log.info("注册验证码已发送: {}", email);
    }

    /**
     * 验证注册验证码
     */
    public boolean verifyRegisterCode(String email, String code) {
        String key = "verify:register:" + email;
        String storedCode = stringRedisTemplate.opsForValue().get(key);

        if (storedCode != null && storedCode.equals(code)) {
            stringRedisTemplate.delete(key);
            return true;
        }
        return false;
    }

    /**
     * 发送修改密码验证码
     */
    public void sendPasswordCode(String email) {
        String code = generateCode();
        String key = "verify:password:" + email;

        if (Boolean.TRUE.equals(stringRedisTemplate.hasKey(key + ":cooldown"))) {
            throw new RuntimeException("验证码发送过于频繁，请稍后再试");
        }

        stringRedisTemplate.opsForValue().set(key, code, expireMinutes, TimeUnit.MINUTES);
        stringRedisTemplate.opsForValue().set(key + ":cooldown", "1", cooldownSeconds, TimeUnit.SECONDS);

        emailService.sendVerificationEmail(email, "修改密码", code);
        log.info("修改密码验证码已发送: {}", email);
    }

    /**
     * 验证修改密码验证码
     */
    public boolean verifyPasswordCode(String email, String code) {
        String key = "verify:password:" + email;
        String storedCode = stringRedisTemplate.opsForValue().get(key);

        if (storedCode != null && storedCode.equals(code)) {
            stringRedisTemplate.delete(key);
            return true;
        }
        return false;
    }

    /**
     * 发送忘记密码验证码
     */
    public void sendForgotPasswordCode(String email) {
        String code = generateCode();
        String key = "verify:forgot:" + email;

        if (Boolean.TRUE.equals(stringRedisTemplate.hasKey(key + ":cooldown"))) {
            throw new RuntimeException("验证码发送过于频繁，请稍后再试");
        }

        stringRedisTemplate.opsForValue().set(key, code, expireMinutes, TimeUnit.MINUTES);
        stringRedisTemplate.opsForValue().set(key + ":cooldown", "1", cooldownSeconds, TimeUnit.SECONDS);

        emailService.sendVerificationEmail(email, "忘记密码", code);
        log.info("忘记密码验证码已发送: {}", email);
    }

    /**
     * 验证忘记密码验证码
     */
    public boolean verifyForgotPasswordCode(String email, String code) {
        String key = "verify:forgot:" + email;
        String storedCode = stringRedisTemplate.opsForValue().get(key);

        if (storedCode != null && storedCode.equals(code)) {
            stringRedisTemplate.delete(key);
            return true;
        }
        return false;
    }

    /**
     * 生成6位数字验证码
     */
    private String generateCode() {
        return String.format("%06d", random.nextInt(1000000));
    }
}
