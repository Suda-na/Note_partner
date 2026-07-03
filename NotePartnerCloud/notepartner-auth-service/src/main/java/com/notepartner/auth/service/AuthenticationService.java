package com.notepartner.auth.service;

import com.notepartner.auth.dto.ChangePasswordDto;
import com.notepartner.auth.dto.LoginDto;
import com.notepartner.auth.dto.RegistrationDto;
import com.notepartner.auth.entity.LoginHistory;
import com.notepartner.auth.entity.RefreshToken;
import com.notepartner.auth.repository.LoginHistoryRepository;
import com.notepartner.auth.repository.RefreshTokenRepository;
import com.notepartner.common.result.R;
import com.notepartner.common.result.ResultCode;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

/**
 * 认证服务
 * 处理用户登录、注册、Token刷新等核心认证逻辑
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AuthenticationService {

    private final RefreshTokenRepository refreshTokenRepository;
    private final LoginHistoryRepository loginHistoryRepository;
    private final JwtAuthenticationService jwtAuthenticationService;
    private final VerificationCodeService verificationCodeService;
    private final PasswordEncoder passwordEncoder;

    @Value("${security.jwt.access-expiration-time}")
    private long accessExpirationTime;

    @Value("${security.jwt.refresh-expiration-time}")
    private long refreshExpirationTime;

    /**
     * 用户注册
     */
    @Transactional
    public R<?> signUp(RegistrationDto request) {
        // 验证验证码
        if (request.getCode() != null && !request.getCode().isEmpty()) {
            if (!verificationCodeService.verifyRegisterCode(request.getEmail(), request.getCode())) {
                return R.fail(ResultCode.CAPTCHA_ERROR);
            }
        }

        // 密码加密
        String encodedPassword = passwordEncoder.encode(request.getPassword());

        // 返回注册信息，由user-service完成实际创建
        Map<String, Object> result = new HashMap<>();
        result.put("email", request.getEmail());
        result.put("fullName", request.getFullName());
        result.put("password", encodedPassword);

        return R.ok(result, "注册信息验证通过");
    }

    /**
     * 用户登录
     */
    @Transactional
    public Map<String, Object> authenticate(LoginDto loginDto, HttpServletRequest request) {
        // 这个方法需要调用user-service验证用户信息
        // 返回token生成所需的信息
        Map<String, Object> result = new HashMap<>();
        result.put("email", loginDto.getEmail());
        result.put("password", loginDto.getPassword());
        return result;
    }

    /**
     * 完整登录流程：生成Token、记录登录历史
     */
    @Transactional
    public Map<String, String> completeLogin(Long userId, String email, String username, Integer role,
                                              HttpServletRequest request) {
        // 生成Token
        String accessToken = jwtAuthenticationService.generateToken(userId, email, username, role.toString(), "access");
        String refreshToken = jwtAuthenticationService.generateToken(userId, email, username, role.toString(), "refresh");

        // 保存RefreshToken
        saveRefreshToken(userId, refreshToken);

        // 记录登录历史
        recordLoginHistory(userId, "LOGIN", request);

        Map<String, String> tokens = new HashMap<>();
        tokens.put("accessToken", accessToken);
        tokens.put("refreshToken", refreshToken);
        return tokens;
    }

    /**
     * 刷新Token
     */
    @Transactional
    public R<?> refreshAuthToken(String refreshToken, HttpServletRequest request) {
        if (refreshToken == null || refreshToken.isEmpty()) {
            return R.fail("RefreshToken不能为空");
        }

        // 验证RefreshToken
        if (!jwtAuthenticationService.validateToken(refreshToken)) {
            return R.fail(ResultCode.TOKEN_EXPIRED);
        }

        // 检查是否为RefreshToken
        if (!jwtAuthenticationService.isRefreshToken(refreshToken)) {
            return R.fail("无效的RefreshToken");
        }

        // 检查数据库中的RefreshToken
        Optional<RefreshToken> storedToken = refreshTokenRepository.findByToken(refreshToken);
        if (storedToken.isEmpty()) {
            return R.fail("RefreshToken不存在");
        }

        // 检查是否过期
        if (storedToken.get().isExpired()) {
            refreshTokenRepository.delete(storedToken.get());
            return R.fail("RefreshToken已过期");
        }

        // 提取用户信息
        Long userId = jwtAuthenticationService.extractUserId(refreshToken);
        String email = jwtAuthenticationService.extractEmail(refreshToken);
        String username = jwtAuthenticationService.extractUsername(refreshToken);
        Integer role = jwtAuthenticationService.extractRole(refreshToken);

        // 删除旧的RefreshToken
        refreshTokenRepository.delete(storedToken.get());

        // 生成新的Token对
        String newAccessToken = jwtAuthenticationService.generateToken(userId, email, username, role.toString(), "access");
        String newRefreshToken = jwtAuthenticationService.generateToken(userId, email, username, role.toString(), "refresh");

        // 保存新的RefreshToken
        saveRefreshToken(userId, newRefreshToken);

        // 记录刷新历史
        recordLoginHistory(userId, "REFRESH", request);

        Map<String, String> tokens = new HashMap<>();
        tokens.put("accessToken", newAccessToken);
        tokens.put("refreshToken", newRefreshToken);

        return R.ok(tokens);
    }

    /**
     * 退出登录
     */
    @Transactional
    public void logoutAuthUser(Long userId) {
        // 删除RefreshToken
        refreshTokenRepository.deleteByUserId(userId);
        log.info("用户退出登录，已删除RefreshToken: userId={}", userId);
    }

    /**
     * 修改密码
     */
    @Transactional
    public R<?> changePassword(Long userId, ChangePasswordDto dto) {
        // 这个方法需要调用user-service验证旧密码并更新新密码
        Map<String, Object> result = new HashMap<>();
        result.put("userId", userId);
        result.put("oldPassword", dto.getOldPassword());
        result.put("newPassword", passwordEncoder.encode(dto.getNewPassword()));
        return R.ok(result, "密码修改请求已接收");
    }

    /**
     * 保存RefreshToken
     */
    private void saveRefreshToken(Long userId, String token) {
        Optional<RefreshToken> existingToken = refreshTokenRepository.findByUserId(userId);

        if (existingToken.isPresent()) {
            RefreshToken refreshToken = existingToken.get();
            refreshToken.setToken(token);
            refreshToken.setExpiryDate(Instant.now().plusMillis(refreshExpirationTime));
            refreshTokenRepository.save(refreshToken);
        } else {
            RefreshToken refreshToken = RefreshToken.builder()
                    .token(token)
                    .userId(userId)
                    .expiryDate(Instant.now().plusMillis(refreshExpirationTime))
                    .build();
            refreshTokenRepository.save(refreshToken);
        }
    }

    /**
     * 记录登录历史
     */
    private void recordLoginHistory(Long userId, String loginType, HttpServletRequest request) {
        String ipAddress = getClientIpAddress(request);
        String userAgent = request.getHeader("User-Agent");

        LoginHistory history = LoginHistory.builder()
                .userId(userId)
                .loginType(loginType)
                .ipAddress(ipAddress)
                .userAgent(userAgent)
                .build();

        loginHistoryRepository.save(history);
    }

    /**
     * 获取客户端真实IP地址
     */
    private String getClientIpAddress(HttpServletRequest request) {
        String xForwardedFor = request.getHeader("X-Forwarded-For");
        if (xForwardedFor != null && !xForwardedFor.isEmpty()) {
            return xForwardedFor.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }
}
