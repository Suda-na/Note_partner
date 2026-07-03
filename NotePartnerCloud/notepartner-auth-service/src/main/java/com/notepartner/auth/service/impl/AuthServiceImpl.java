package com.notepartner.auth.service.impl;

import cn.hutool.core.util.IdUtil;
import cn.hutool.crypto.digest.BCrypt;
import com.notepartner.auth.dto.LoginRequest;
import com.notepartner.auth.dto.LoginResponse;
import com.notepartner.auth.dto.RegisterRequest;
import com.notepartner.auth.dto.UserResponse;
import com.notepartner.auth.entity.LoginHistory;
import com.notepartner.auth.entity.User;
import com.notepartner.auth.repository.LoginHistoryRepository;
import com.notepartner.auth.repository.UserRepository;
import com.notepartner.auth.service.AuthService;
import com.notepartner.common.enums.UserRole;
import com.notepartner.common.enums.UserStatus;
import com.notepartner.common.exception.BusinessException;
import com.notepartner.common.result.ResultCode;
import com.notepartner.common.utils.RedisUtils;
import com.notepartner.common.result.R;
import io.jsonwebtoken.*;
import io.jsonwebtoken.security.Keys;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;
import org.springframework.web.multipart.MultipartFile;

import javax.crypto.SecretKey;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.TimeUnit;

/**
 * 认证服务实现类
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AuthServiceImpl implements AuthService {

    private final UserRepository userRepository;
    private final RedisUtils redisUtils;
    private final LoginHistoryRepository loginHistoryRepository;

    @Value("${jwt.secret:${security.jwt.secret-key:notepartner-jwt-secret-key-for-gateway-2024-must-be-at-least-32-bytes}}")
    private String jwtSecret;

    @Value("${security.jwt.access-expiration-time:3600000}")
    private Long accessTokenExpiration;  // 毫秒

    @Value("${security.jwt.refresh-expiration-time:604800000}")
    private Long refreshTokenExpiration;  // 毫秒

    @Value("${notepartner.file-service.url:http://localhost:8089}")
    private String fileServiceUrl;

    private static final String TOKEN_BLACKLIST_PREFIX = "token:blacklist:";
    private static final String VERIFY_CODE_PREFIX = "verify:code:";

    @Override
    public LoginResponse login(LoginRequest request) {
        // 查询用户（支持邮箱或全名登录）
        User user = userRepository.findByEmailOrFullName(request.getEmail()).orElse(null);

        if (user == null) {
            throw new BusinessException(ResultCode.USER_LOGIN_ERROR);
        }

        // 检查用户状态
        if (user.getStatus() == UserStatus.INACTIVE || user.getStatus() == UserStatus.REJECTED) {
            throw new BusinessException(ResultCode.USER_DISABLED);
        }

        // 验证密码
        if (!BCrypt.checkpw(request.getPassword(), user.getPassword())) {
            throw new BusinessException(ResultCode.USER_LOGIN_ERROR);
        }

        // 生成Token
        String accessToken = generateAccessToken(user);
        String refreshToken = generateRefreshToken(user);

        // 记录登录历史
        recordLoginHistory(user.getId(), "LOGIN");

        // 构建响应
        return LoginResponse.builder()
                .accessToken(accessToken)
                .refreshToken(refreshToken)
                .tokenType("Bearer")
                .expiresIn(accessTokenExpiration / 1000)  // 转换为秒
                .userId(user.getId())
                .username(user.getFullName())
                .role(user.getRole())
                .avatar(user.getProfilePicture())
                .build();
    }

    @Override
    @Transactional
    public UserResponse register(RegisterRequest request) {
        // 验证密码一致性
        if (!request.getPassword().equals(request.getConfirmPassword())) {
            throw new BusinessException("两次密码不一致");
        }

        // 检查全名是否已存在
        Long count = userRepository.countByFullName(request.getFullName());
        if (count > 0) {
            throw new BusinessException(ResultCode.USER_ALREADY_EXISTS);
        }

        // 检查邮箱是否已存在
        if (request.getEmail() != null) {
            count = userRepository.countByEmail(request.getEmail());
            if (count > 0) {
                throw new BusinessException(ResultCode.EMAIL_ALREADY_BOUND);
            }
        }

        // 检查手机号是否已存在
        if (request.getPhone() != null) {
            count = userRepository.countByPhone(request.getPhone());
            if (count > 0) {
                throw new BusinessException(ResultCode.PHONE_ALREADY_BOUND);
            }
        }

        // 用户端注册（角色为普通用户）必须验证邮箱验证码
        Integer role = request.getRole() != null ? request.getRole() : UserRole.USER.getValue();
        if (role == UserRole.USER.getValue()) {
            String code = request.getCode();
            if (code == null || code.isEmpty()) {
                throw new BusinessException("验证码不能为空");
            }
            String cacheCode = redisUtils.get(VERIFY_CODE_PREFIX + "register:" + request.getEmail());
            if (cacheCode == null || !cacheCode.equals(code)) {
                throw new BusinessException("验证码错误或已过期");
            }
            // 验证通过后删除验证码，防止重放
            redisUtils.delete(VERIFY_CODE_PREFIX + "register:" + request.getEmail());
        }

        // 创建用户
        User user = new User();
        user.setFullName(request.getFullName());
        user.setPassword(BCrypt.hashpw(request.getPassword()));
        user.setEmail(request.getEmail());
        user.setPhone(request.getPhone());
        user.setRole(role);
        // 普通用户直接激活；管理员默认进入待审批，但首个管理员自动激活
        boolean isAdminRole = UserRole.ADMIN.getValue() == role || UserRole.SUPER_ADMIN.getValue() == role;
        if (isAdminRole) {
            boolean isFirstAdmin = userRepository.countByRole(UserRole.ADMIN.getValue()) == 0
                    && userRepository.countByRole(UserRole.SUPER_ADMIN.getValue()) == 0;
            user.setStatus(isFirstAdmin ? UserStatus.ACTIVE : UserStatus.PENDING);
        } else {
            user.setStatus(UserStatus.ACTIVE);
        }
        user.setDeleted(0);

        userRepository.save(user);

        log.info("用户注册成功: {}", user.getFullName());

        return UserResponse.builder()
                .id(user.getId())
                .fullName(user.getFullName())
                .email(user.getEmail())
                .status(user.getStatus().name())
                .role(user.getRole())
                .createdAt(user.getCreatedAt())
                .updatedAt(user.getUpdatedAt())
                .profilePicture(user.getProfilePicture())
                .build();
    }

    @Override
    public LoginResponse refreshToken(String refreshToken) {
        try {
            // 验证RefreshToken
            Claims claims = parseToken(refreshToken);
            Long userId = claims.get("userId", Long.class);
            String tokenType = claims.get("tokenType", String.class);

            if (!"refresh".equals(tokenType)) {
                throw new BusinessException(ResultCode.TOKEN_INVALID);
            }

            // 查询用户
            User user = userRepository.findById(userId).orElse(null);
            if (user == null || user.getStatus() != UserStatus.ACTIVE) {
                throw new BusinessException(ResultCode.USER_DISABLED);
            }

            // 生成新的Token
            String newAccessToken = generateAccessToken(user);
            String newRefreshToken = generateRefreshToken(user);

            // 记录刷新历史（Token刷新计入登录次数）
            recordLoginHistory(user.getId(), "REFRESH");

            return LoginResponse.builder()
                    .accessToken(newAccessToken)
                    .refreshToken(newRefreshToken)
                    .tokenType("Bearer")
                    .expiresIn(accessTokenExpiration / 1000)  // 转换为秒
                    .userId(user.getId())
                    .username(user.getFullName())
                    .role(user.getRole())
                    .avatar(user.getProfilePicture())
                    .build();
        } catch (BusinessException e) {
            throw e;
        } catch (Exception e) {
            log.error("刷新Token失败", e);
            throw new BusinessException(ResultCode.TOKEN_INVALID);
        }
    }

    @Override
    public void logout(String accessToken) {
        try {
            Claims claims = parseToken(accessToken);
            Long expiration = claims.getExpiration().getTime() - System.currentTimeMillis();
            
            if (expiration > 0) {
                // 将Token加入黑名单
                redisUtils.set(TOKEN_BLACKLIST_PREFIX + accessToken, "1", expiration, TimeUnit.MILLISECONDS);
            }
            
            log.info("用户退出登录成功");
        } catch (Exception e) {
            log.warn("退出登录处理异常", e);
        }
    }

    @Override
    public UserResponse getCurrentUser(Long userId) {
        User user = userRepository.findById(userId).orElse(null);
        if (user == null) {
            throw new BusinessException(ResultCode.USER_NOT_FOUND);
        }

        return UserResponse.builder()
                .id(user.getId())
                .fullName(user.getFullName())
                .email(user.getEmail())
                .status(user.getStatus().name())
                .role(user.getRole())
                .createdAt(user.getCreatedAt())
                .updatedAt(user.getUpdatedAt())
                .profilePicture(user.getProfilePicture())
                .build();
    }

    @Override
    @Transactional
    public void changePassword(Long userId, String oldPassword, String newPassword) {
        User user = userRepository.findById(userId).orElse(null);
        if (user == null) {
            throw new BusinessException(ResultCode.USER_NOT_FOUND);
        }

        // 验证旧密码
        if (!BCrypt.checkpw(oldPassword, user.getPassword())) {
            throw new BusinessException(ResultCode.PASSWORD_ERROR);
        }

        // 检查新密码不能与旧密码相同
        if (BCrypt.checkpw(newPassword, user.getPassword())) {
            throw new BusinessException("新密码不能与旧密码相同");
        }

        // 更新密码
        user.setPassword(BCrypt.hashpw(newPassword));
        userRepository.save(user);

        log.info("用户修改密码成功: {}", userId);
    }

    @Override
    public void bindPhone(Long userId, String phone, String code) {
        // 验证验证码
        String cacheCode = redisUtils.get(VERIFY_CODE_PREFIX + phone);
        if (cacheCode == null || !cacheCode.equals(code)) {
            throw new BusinessException(ResultCode.CAPTCHA_ERROR);
        }

        // 检查手机号是否已被绑定
        Long count = userRepository.countByPhoneAndIdNot(phone, userId);
        if (count > 0) {
            throw new BusinessException(ResultCode.PHONE_ALREADY_BOUND);
        }

        // 更新手机号
        User user = userRepository.findById(userId).orElse(null);
        if (user == null) {
            throw new BusinessException(ResultCode.USER_NOT_FOUND);
        }
        user.setPhone(phone);
        userRepository.save(user);

        // 删除验证码
        redisUtils.delete(VERIFY_CODE_PREFIX + phone);

        log.info("用户绑定手机号成功: {} -> {}", userId, phone);
    }

    @Override
    public void sendVerifyCode(String phone) {
        // 生成6位验证码
        String code = IdUtil.fastSimpleUUID().substring(0, 6);

        // 保存到Redis，5分钟有效
        redisUtils.set(VERIFY_CODE_PREFIX + phone, code, 5, TimeUnit.MINUTES);

        // TODO: 调用短信服务发送验证码
        log.info("发送验证码: {} -> {}", phone, code);
    }

    @Override
    public boolean validateToken(String token) {
        try {
            // 检查Token是否在黑名单中
            if (redisUtils.hasKey(TOKEN_BLACKLIST_PREFIX + token)) {
                return false;
            }

            // 解析Token
            Claims claims = parseToken(token);
            return claims.getExpiration().after(new Date());
        } catch (Exception e) {
            return false;
        }
    }

    @Override
    @Transactional
    public UserResponse updateProfile(Long userId, Map<String, String> updates) {
        User user = userRepository.findById(userId).orElse(null);
        if (user == null) {
            throw new BusinessException(ResultCode.USER_NOT_FOUND);
        }

        // 更新允许的字段
        if (updates.containsKey("fullName")) {
            String fullName = updates.get("fullName");
            if (fullName != null && !fullName.isEmpty()) {
                // 检查全名是否已存在
                Long count = userRepository.countByFullNameAndIdNot(fullName, userId);
                if (count > 0) {
                    throw new BusinessException("用户名已存在");
                }
                user.setFullName(fullName);
            }
        }

        if (updates.containsKey("email")) {
            String email = updates.get("email");
            if (email != null && !email.isEmpty()) {
                // 检查邮箱是否已存在
                Long count = userRepository.countByEmailAndIdNot(email, userId);
                if (count > 0) {
                    throw new BusinessException("邮箱已被绑定");
                }
                user.setEmail(email);
            }
        }

        if (updates.containsKey("phone")) {
            String phone = updates.get("phone");
            if (phone != null && !phone.isEmpty()) {
                // 检查手机号是否已存在
                Long count = userRepository.countByPhoneAndIdNot(phone, userId);
                if (count > 0) {
                    throw new BusinessException("手机号已被绑定");
                }
                user.setPhone(phone);
            }
        }

        userRepository.save(user);

        log.info("用户更新个人信息成功: {}", userId);

        return UserResponse.builder()
                .id(user.getId())
                .fullName(user.getFullName())
                .email(user.getEmail())
                .status(user.getStatus().name())
                .role(user.getRole())
                .createdAt(user.getCreatedAt())
                .updatedAt(user.getUpdatedAt())
                .profilePicture(user.getProfilePicture())
                .build();
    }

    @Override
    @Transactional
    public UserResponse uploadAvatar(Long userId, MultipartFile file) {
        User user = userRepository.findById(userId).orElse(null);
        if (user == null) {
            throw new BusinessException(ResultCode.USER_NOT_FOUND);
        }

        if (file == null || file.isEmpty()) {
            throw new BusinessException("请选择要上传的文件");
        }
        String contentType = file.getContentType();
        if (contentType == null || !contentType.startsWith("image/")) {
            throw new BusinessException("请选择图片文件");
        }
        if (file.getSize() > 10 * 1024 * 1024) {
            throw new BusinessException("图片大小不能超过 10MB");
        }

        try {
            // 通过 file-service 上传到 MinIO
            RestTemplate restTemplate = new RestTemplate();
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.MULTIPART_FORM_DATA);

            MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
            body.add("file", new MultipartFileResource(file));

            HttpEntity<MultiValueMap<String, Object>> requestEntity = new HttpEntity<>(body, headers);

            ResponseEntity<R<String>> response = restTemplate.exchange(
                    fileServiceUrl + "/api/v1/images/avatar",
                    HttpMethod.POST,
                    requestEntity,
                    new ParameterizedTypeReference<R<String>>() {}
            );

            R<String> result = response.getBody();
            if (result == null || result.getObject() == null) {
                throw new BusinessException("头像上传失败");
            }

            String avatarUrl = result.getObject();
            user.setProfilePicture(avatarUrl);
            userRepository.save(user);

            log.info("用户上传头像成功: {}", userId);

            return UserResponse.builder()
                    .id(user.getId())
                    .fullName(user.getFullName())
                    .email(user.getEmail())
                    .status(user.getStatus().name())
                    .role(user.getRole())
                    .createdAt(user.getCreatedAt())
                    .updatedAt(user.getUpdatedAt())
                    .profilePicture(user.getProfilePicture())
                    .build();
        } catch (BusinessException e) {
            throw e;
        } catch (Exception e) {
            log.error("上传头像失败", e);
            throw new BusinessException("上传头像失败: " + e.getMessage());
        }
    }

    /**
     * 用于 RestTemplate 上传 MultipartFile
     */
    private static class MultipartFileResource extends ByteArrayResource {
        private final String filename;

        public MultipartFileResource(MultipartFile file) throws IOException {
            super(file.getBytes());
            this.filename = file.getOriginalFilename() != null ? file.getOriginalFilename() : "avatar";
        }

        @Override
        public String getFilename() {
            return filename;
        }
    }

    @Override
    public void sendForgotPasswordCode(String email) {
        // 检查邮箱是否存在
        User user = userRepository.findByEmail(email).orElse(null);
        if (user == null) {
            throw new BusinessException("该邮箱未注册");
        }

        // 生成6位验证码
        String code = IdUtil.fastSimpleUUID().substring(0, 6);

        // 保存到Redis，5分钟有效
        redisUtils.set(VERIFY_CODE_PREFIX + "forgot:" + email, code, 5, TimeUnit.MINUTES);

        // TODO: 调用邮件服务发送验证码
        log.info("发送忘记密码验证码: {} -> {}", email, code);
    }

    @Override
    public boolean verifyOtp(String email, String code) {
        String cacheCode = redisUtils.get(VERIFY_CODE_PREFIX + "forgot:" + email);
        return cacheCode != null && cacheCode.equals(code);
    }

    @Override
    @Transactional
    public void resetPassword(String email, String code, String newPassword) {
        // 验证验证码
        String cacheCode = redisUtils.get(VERIFY_CODE_PREFIX + "forgot:" + email);
        if (cacheCode == null || !cacheCode.equals(code)) {
            throw new BusinessException("验证码错误或已过期");
        }

        // 查找用户
        User user = userRepository.findByEmail(email).orElse(null);
        if (user == null) {
            throw new BusinessException("用户不存在");
        }

        // 更新密码
        user.setPassword(BCrypt.hashpw(newPassword));
        userRepository.save(user);

        // 删除验证码
        redisUtils.delete(VERIFY_CODE_PREFIX + "forgot:" + email);

        log.info("用户重置密码成功: {}", user.getId());
    }

    @Override
    public void sendRegisterCode(String email) {
        // 检查邮箱是否已被注册
        Long count = userRepository.countByEmail(email);
        if (count > 0) {
            throw new BusinessException("该邮箱已被注册");
        }

        // 生成6位验证码
        String code = IdUtil.fastSimpleUUID().substring(0, 6);

        // 保存到Redis，5分钟有效
        redisUtils.set(VERIFY_CODE_PREFIX + "register:" + email, code, 5, TimeUnit.MINUTES);

        // TODO: 调用邮件服务发送验证码
        log.info("发送注册验证码: {} -> {}", email, code);
    }

    @Override
    public void sendPasswordCode(String email) {
        // 检查邮箱是否存在
        User user = userRepository.findByEmail(email).orElse(null);
        if (user == null) {
            throw new BusinessException("该邮箱未注册");
        }

        // 生成6位验证码
        String code = IdUtil.fastSimpleUUID().substring(0, 6);

        // 保存到Redis，5分钟有效
        redisUtils.set(VERIFY_CODE_PREFIX + "password:" + email, code, 5, TimeUnit.MINUTES);

        // TODO: 调用邮件服务发送验证码
        log.info("发送修改密码验证码: {} -> {}", email, code);
    }

    @Override
    public boolean checkUserExists(String email) {
        Long count = userRepository.countByEmail(email);
        return count > 0;
    }

    @Override
    public long getAccessTokenExpiration() {
        return accessTokenExpiration;
    }

    @Override
    public long getRefreshTokenExpiration() {
        return refreshTokenExpiration;
    }

    /**
     * 生成访问令牌
     */
    private String generateAccessToken(User user) {
        return Jwts.builder()
                .setSubject(String.valueOf(user.getId()))
                .claim("userId", user.getId())
                .claim("username", user.getFullName())
                .claim("role", user.getRole())
                .claim("tokenType", "access")
                .setIssuedAt(new Date())
                .setExpiration(new Date(System.currentTimeMillis() + accessTokenExpiration))
                .signWith(getSigningKey())
                .compact();
    }

    /**
     * 生成刷新令牌
     */
    private String generateRefreshToken(User user) {
        return Jwts.builder()
                .setSubject(String.valueOf(user.getId()))
                .claim("userId", user.getId())
                .claim("tokenType", "refresh")
                .setIssuedAt(new Date())
                .setExpiration(new Date(System.currentTimeMillis() + refreshTokenExpiration))
                .signWith(getSigningKey())
                .compact();
    }

    /**
     * 解析Token
     */
    private Claims parseToken(String token) {
        return Jwts.parserBuilder()
                .setSigningKey(getSigningKey())
                .build()
                .parseClaimsJws(token)
                .getBody();
    }

    /**
     * 获取签名密钥
     */
    private SecretKey getSigningKey() {
        if (jwtSecret == null || jwtSecret.isEmpty()) {
            jwtSecret = "notepartner-jwt-secret-key-for-gateway-2024-must-be-at-least-32-bytes";
            log.warn("JWT secret key not configured, using default key");
        }
        byte[] keyBytes = jwtSecret.getBytes(StandardCharsets.UTF_8);
        return Keys.hmacShaKeyFor(keyBytes);
    }

    /**
     * 记录登录历史
     * 用于管理端统计今日登录次数和独立用户数
     */
    private void recordLoginHistory(Long userId, String loginType) {
        try {
            ServletRequestAttributes attributes = (ServletRequestAttributes) RequestContextHolder.getRequestAttributes();
            if (attributes == null) {
                log.warn("无法记录登录历史：当前线程没有请求上下文");
                return;
            }

            HttpServletRequest httpRequest = attributes.getRequest();
            String ipAddress = getClientIpAddress(httpRequest);
            String userAgent = httpRequest.getHeader("User-Agent");

            LoginHistory history = LoginHistory.builder()
                    .userId(userId)
                    .loginType(loginType)
                    .ipAddress(ipAddress)
                    .userAgent(userAgent)
                    .build();

            loginHistoryRepository.save(history);
            log.debug("登录历史记录成功: userId={}, type={}", userId, loginType);
        } catch (Exception e) {
            log.error("记录登录历史失败", e);
        }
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
