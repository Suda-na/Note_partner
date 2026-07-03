package com.notepartner.services;

import java.time.Instant;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.Random;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.dao.DataAccessException;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.authentication.logout.SecurityContextLogoutHandler;
import org.springframework.stereotype.Service;
import org.springframework.web.bind.annotation.RequestBody;
import com.notepartner.dto.LoginDto;
import com.notepartner.dto.RegistrationDto;
import com.notepartner.entities.RefreshToken;
import com.notepartner.entities.User;
import com.notepartner.enums.UserRole;
import com.notepartner.exceptions.auth.TokenDeletionException;
import com.notepartner.exceptions.auth.TokenExpiredException;
import com.notepartner.exceptions.auth.TokenMissingOrInvalidException;
import com.notepartner.exceptions.users.RegistrationException;
import com.notepartner.exceptions.users.UserAlreadyExistException;
import com.notepartner.exceptions.users.UserInactiveException;
import com.notepartner.exceptions.users.UserNotFoundException;
import com.notepartner.entities.LoginHistory;
import com.notepartner.repositories.LoginHistoryRepository;
import com.notepartner.repositories.RefreshTokenRepository;
import com.notepartner.repositories.SystemConfigRepository;
import com.notepartner.repositories.UserRepository;
import com.notepartner.utility.UserUtils;
import com.notepartner.utility.Utils.Status;
import com.notepartner.utility.Utils.TokenType;

import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;

@Service
@Slf4j
public class AuthenticationService {

    private Random random = new Random();

    @Value("${security.jwt.refresh-expiration-time}")
    private Long refreshTokenDurationMs;

    @Value("${security.jwt.access-expiration-time}")
    private Long accessTokenDurationMs;

    public Long getAccessTokenDurationMs() {
        return accessTokenDurationMs;
    }

    public Long getRefreshTokenDurationMs() {
        return refreshTokenDurationMs;
    }

    @Autowired
    private JwtAuthenticationService jwtAuthenticationService;

    @Autowired
    private UserService userService;

    @Autowired
    private RefreshTokenRepository refreshTokenRepository;

    @Autowired
    private EmailService emailService;

    @Autowired
    private VerificationCodeService verificationCodeService;

    @Autowired
    private JwtAuthenticationService jwtService;

	@Autowired
	private UserRepository userRepository;

	@Autowired
	private LoginHistoryRepository loginHistoryRepository;

	@Autowired
	private SystemConfigRepository configRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private AuthenticationManager authenticationManager;

    @CacheEvict(value = "dashboardStats", allEntries = true)
    public User signUp(RegistrationDto input) {
        // 校验邮箱验证码
        if (input.getVerificationCode() == null || input.getVerificationCode().isEmpty()) {
            throw new IllegalArgumentException("验证码不能为空");
        }
        if (!verificationCodeService.verifyRegisterCode(input.getEmail(), input.getVerificationCode())) {
            throw new IllegalArgumentException("验证码错误或已过期");
        }
        Optional<User> existingUser = userRepository.findByEmail(input.getEmail());
        if (existingUser.isPresent())
            throw new UserAlreadyExistException();
        
        // 检查是否需要注册审批
        boolean requireApproval = configRepository.findByConfigKey("require_approval")
                .map(config -> "true".equals(config.getConfigValue()))
                .orElse(false);
        
        User newUser = null;
        try {
            Status initialStatus = requireApproval ? Status.PENDING : Status.ACTIVE;
            newUser = new User().setFullName(input.getFullName()).setEmail(input.getEmail())
                    .setPassword(passwordEncoder.encode(input.getPassword())).setStatus(initialStatus);
            return userRepository.save(newUser);
        } catch (Exception exp) {
            log.error(UserUtils.ERROR_PERSISTING_USER, newUser, exp);
            throw new RegistrationException(exp.getMessage());
        }
    }

    @CacheEvict(value = "dashboardStats", allEntries = true)
    public User adminSignUp(RegistrationDto input) {
        Optional<User> existingUser = userRepository.findByEmail(input.getEmail());
        if (existingUser.isPresent())
            throw new UserAlreadyExistException();
        User newUser = null;
        try {
            newUser = new User().setFullName(input.getFullName()).setEmail(input.getEmail())
                    .setPassword(passwordEncoder.encode(input.getPassword())).setStatus(Status.ACTIVE);
            newUser.setUserRole(UserRole.ADMIN);
            return userRepository.save(newUser);
        } catch (Exception exp) {
            log.error(UserUtils.ERROR_PERSISTING_USER, newUser, exp);
            throw new RegistrationException(exp.getMessage());
        }
    }

    public User authenticate(LoginDto input) {
        Authentication authentication = authenticationManager
                .authenticate(new UsernamePasswordAuthenticationToken(input.getEmail(), input.getPassword()));
        SecurityContextHolder.getContext().setAuthentication(authentication);
        // 从数据库重新查询 User，避免使用缓存中的脱管实体（Hibernate 懒加载代理在 Session 外会报错）
        User user = userRepository.findByEmail(input.getEmail())
                .orElseThrow(() -> new UserNotFoundException("User not found with email: " + input.getEmail()));
        return user;
    }

    public User authenticate(@RequestBody LoginDto loginUserDto, HttpServletRequest request, HttpServletResponse response) {
        User authenticatedUser = authenticate(loginUserDto);
        
        // 检查用户状态
        Status status = authenticatedUser.getStatus();
        if (status == Status.INACTIVE) {
            throw new UserInactiveException();
        } else if (status == Status.PENDING) {
            throw new UserInactiveException("您的账户正在等待管理员审批，请稍后再试");
        } else if (status == Status.REJECTED) {
            throw new UserInactiveException("您的注册申请已被拒绝，请联系管理员");
        }
        
        boolean isSecure = request.isSecure();
        setTokensAndCookies(authenticatedUser, response, isSecure);
        // 记录登录历史（含IP和User-Agent）
        recordLoginHistory(authenticatedUser, "LOGIN", request);
        return authenticatedUser;
    }

    public void setTokensAndCookies(User user, HttpServletResponse response, boolean isSecure) {
        String jwtAccessToken = jwtService.generateToken(user);
        Cookie newAccessTokenCookie = createAndReturnCookieWithAccessToken(jwtAccessToken, isSecure);
        RefreshToken refreshToken = createRefreshToken(user);
        Cookie newRefreshTokenCookie = createAndReturnCookieWithRefreshToken(refreshToken, isSecure);
        addCookies(response, isSecure, newAccessTokenCookie, newRefreshTokenCookie);
    }

    public Cookie createAndReturnCookieWithRefreshToken(RefreshToken token, boolean isSecure) {
        Cookie newRefreshTokenCookie = new Cookie(TokenType.REFRESH_TOKEN.getValue(), token.getToken());
        newRefreshTokenCookie.setHttpOnly(true);
        newRefreshTokenCookie.setPath("/");
        newRefreshTokenCookie.setSecure(isSecure);
        newRefreshTokenCookie.setMaxAge((int) (refreshTokenDurationMs / 1000));
        return newRefreshTokenCookie;
    }

    public Cookie createAndReturnCookieWithAccessToken(String token, boolean isSecure) {
        Cookie newAccessTokenCookie = new Cookie(TokenType.ACCESS_TOKEN.getValue(), token);
        newAccessTokenCookie.setHttpOnly(true);
        newAccessTokenCookie.setSecure(isSecure);
        newAccessTokenCookie.setPath("/");
        newAccessTokenCookie.setMaxAge((int) (accessTokenDurationMs / 1000));
        return newAccessTokenCookie;
    }

    public void addCookies(HttpServletResponse response, boolean isSecure, Cookie... cookies) {
        for (Cookie cookie : cookies) {
            StringBuilder cookieHeader = new StringBuilder();
            cookieHeader.append(cookie.getName()).append("=").append(cookie.getValue())
                    .append("; Max-Age=").append(cookie.getMaxAge())
                    .append("; Path=").append(cookie.getPath())
                    .append("; HttpOnly")
                    .append("; SameSite=Lax");
            if (isSecure) {
                cookieHeader.append("; Secure");
            }
            response.addHeader("Set-Cookie", cookieHeader.toString());
        }
    }

    public boolean forgot(String email) {
        // 修复 BUG-BE-02：使用 VerificationCodeService 存储 OTP 到 Redis，
        // 后续可通过 verifyOtp 校验、resetPassword 重置密码
        // 同时修复 BUG-BE-09：使用 6 位验证码（由 VerificationCodeService.generateCode 生成）
        return verificationCodeService.sendForgotPasswordCode(email);
    }

    /**
     * 校验忘记密码验证码
     * @param email 用户邮箱
     * @param otp   用户输入的验证码
     * @return 是否校验通过
     */
    public boolean verifyOtp(String email, String otp) {
        return verificationCodeService.verifyForgotPasswordCode(email, otp);
    }

    /**
     * 重置密码（忘记密码流程的最后一步）
     * @param email       用户邮箱
     * @param otp         验证码（需先校验通过）
     * @param newPassword 新密码
     * @return 是否重置成功
     */
    @Transactional
    public boolean resetPassword(String email, String otp, String newPassword) {
        // 1. 再次校验 OTP（校验通过后会删除，防止重复使用）
        if (!verificationCodeService.verifyForgotPasswordCode(email, otp)) {
            return false;
        }
        // 2. 查找用户
        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new UserNotFoundException("User not found with email: " + email));
        // 3. 更新密码
        user.setPassword(passwordEncoder.encode(newPassword));
        userRepository.save(user);
        // 4. 删除该用户的所有刷新令牌，强制其他设备重新登录
        try {
            refreshTokenRepository.deleteByUser(user);
        } catch (Exception e) {
            log.warn("Failed to delete refresh tokens after password reset for user: {}", email, e);
        }
        return true;
    }

    @Transactional
    public User refreshAuthToken(HttpServletRequest request, HttpServletResponse response) {
        Cookie[] cookies = request.getCookies();
        String refreshTokenValue = null;
        if (cookies != null) {
            for (Cookie cookie : cookies) {
                if (TokenType.REFRESH_TOKEN.getValue().equals(cookie.getName())) {
                    refreshTokenValue = cookie.getValue();
                    break;
                }
            }
        }
        if (refreshTokenValue == null) {
            throw new TokenMissingOrInvalidException("Refresh token is missing or invalid");
        }
        Optional<RefreshToken> tokenOptional = getRefreshToken(refreshTokenValue);
        if (tokenOptional.isEmpty()) {
            throw new TokenMissingOrInvalidException("Refresh token missing from database");
        }
        RefreshToken refreshToken = tokenOptional.get();
        User user = refreshToken.getUser();
        if (isRefreshTokenExpired(refreshToken)) {
            // 过期 token 直接删除，不再走 createRefreshToken 的更新逻辑
            refreshTokenRepository.delete(refreshToken);
            throw new TokenExpiredException("Refresh token has expired");
        }
        // 使用 createRefreshToken 的查询-更新/插入模式，避免并发唯一索引冲突
        boolean isSecure = request.isSecure();
        setTokensAndCookies(user, response, isSecure);
        // 记录Token刷新历史（也算一次登录行为）
        recordLoginHistory(user, "REFRESH", request);
        return user;
    }

    public Optional<RefreshToken> getRefreshToken(String token) {
        return refreshTokenRepository.findByToken(token);
    }

    @Transactional
    public RefreshToken createRefreshToken(User authUser) {
        User user = authUser;
        String newTokenValue = jwtAuthenticationService.generateRefreshToken(user);
        Instant newExpiryDate = Instant.now().plusMillis(refreshTokenDurationMs);

        // 查询-更新/插入模式：先查询旧 token，存在则更新而非删-插
        Optional<RefreshToken> existingToken = refreshTokenRepository.findByUser(user);
        if (existingToken.isPresent()) {
            RefreshToken token = existingToken.get();
            token.setToken(newTokenValue);
            token.setExpiryDate(newExpiryDate);
            return refreshTokenRepository.save(token);
        }
        // 不存在则插入，捕获并发冲突
        RefreshToken refreshToken = new RefreshToken();
        refreshToken.setUser(user);
        refreshToken.setToken(newTokenValue);
        refreshToken.setExpiryDate(newExpiryDate);
        try {
            return refreshTokenRepository.save(refreshToken);
        } catch (org.springframework.dao.DataIntegrityViolationException e) {
            // 并发写入冲突：另一个线程已插入，改为查询并更新
            log.warn("RefreshToken concurrent write detected for user: {}, retrying update", authUser.getEmail());
            RefreshToken existing = refreshTokenRepository.findByUser(user)
                    .orElseThrow(() -> new TokenDeletionException("Failed to recover from concurrent token creation"));
            existing.setToken(newTokenValue);
            existing.setExpiryDate(newExpiryDate);
            return refreshTokenRepository.save(existing);
        }
    }

    public boolean isRefreshTokenExpired(RefreshToken token) {
        return token.getExpiryDate().isBefore(Instant.now());
    }

    /**
     * 记录登录历史（用于仪表盘统计登录次数）
     */
    private void recordLoginHistory(User user, String loginType, HttpServletRequest request) {
        try {
            String ip = "unknown";
            String userAgent = "unknown";
            if (request != null) {
                ip = getClientIp(request);
                userAgent = request.getHeader("User-Agent");
            }
            LoginHistory history = LoginHistory.builder()
                    .user(user)
                    .loginType(loginType)
                    .ipAddress(ip)
                    .userAgent(userAgent)
                    .build();
            loginHistoryRepository.save(history);
        } catch (Exception e) {
            log.warn("记录登录历史失败: {}", e.getMessage());
        }
    }

    private String getClientIp(HttpServletRequest request) {
        String ip = request.getHeader("X-Forwarded-For");
        if (ip != null && !ip.isEmpty() && !"unknown".equalsIgnoreCase(ip)) {
            return ip.split(",")[0].trim();
        }
        ip = request.getHeader("X-Real-IP");
        if (ip != null && !ip.isEmpty() && !"unknown".equalsIgnoreCase(ip)) {
            return ip;
        }
        return request.getRemoteAddr();
    }

    public int deleteTokenForUser(User user) {
        try {
            return refreshTokenRepository.deleteByUser(user);
        } catch (DataAccessException dae) {
            log.error("Failed to delete token due to database error.");
            throw new TokenDeletionException("Failed to delete token due to database error.");
        } catch (IllegalArgumentException iae) {
            log.error("Invalid user provided for token deletion.");
            throw new TokenDeletionException("Invalid user provided for token deletion.");
        } catch (Exception e) {
            log.error("An unexpected error occurred while deleting tokens.");
            throw new TokenDeletionException("An unexpected error occurred while deleting tokens.");
        }
    }

    public void logoutAuthUser(HttpServletRequest request, HttpServletResponse response) {
        Cookie[] cookiesArray = request.getCookies();
        User user = null;
        boolean isSecure = request.isSecure();
        if (cookiesArray != null) {
            for (Cookie cookie : cookiesArray) {
                if ("accessToken".equals(cookie.getName()) || "refreshToken".equals(cookie.getName())) {
                    if ("accessToken".equals(cookie.getName())) {
                        String accessTokenString = cookie.getValue();
                        user = userService.getUserFromJwt(accessTokenString);
                    }
                    StringBuilder cookieHeader = new StringBuilder();
                    cookieHeader.append(cookie.getName()).append("=")
                            .append("; Max-Age=0")
                            .append("; Path=/")
                            .append("; HttpOnly");
                    if (isSecure) {
                        cookieHeader.append("; SameSite=none; Secure");
                    }
                    response.addHeader("Set-Cookie", cookieHeader.toString());
                }
            }
        }
        if (user != null) {
            // 精确删除：只删除一次，避免冗余 delete
            refreshTokenRepository.deleteByUser(user);
        }
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null) {
            new SecurityContextLogoutHandler().logout(request, response, auth);
        }
        SecurityContextHolder.clearContext();
    }
}
