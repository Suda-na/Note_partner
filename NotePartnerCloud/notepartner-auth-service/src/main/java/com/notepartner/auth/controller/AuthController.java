package com.notepartner.auth.controller;

import com.notepartner.auth.dto.LoginRequest;
import com.notepartner.auth.dto.LoginResponse;
import com.notepartner.auth.dto.RegisterRequest;
import com.notepartner.auth.dto.UserResponse;
import com.notepartner.auth.service.AuthService;
import com.notepartner.common.enums.UserRole;
import com.notepartner.common.result.R;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.util.HashMap;
import java.util.Map;

/**
 * 认证控制器 - 兼容单体应用所有端点
 */
@Tag(name = "认证管理", description = "用户登录、注册、Token管理")
@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    // ==================== 登录相关 ====================

    @Operation(summary = "用户登录")
    @PostMapping("/login")
    public ResponseEntity<?> login(@Valid @RequestBody LoginRequest request,
                                   HttpServletRequest httpRequest,
                                   HttpServletResponse httpResponse) {
        LoginResponse loginResponse = authService.login(request);
        UserResponse userResponse = authService.getCurrentUser(loginResponse.getUserId());

        // 设置 HttpOnly Cookie（与单体应用一致）
        boolean isSecure = httpRequest.isSecure();
        setTokenCookies(httpResponse, loginResponse.getAccessToken(), loginResponse.getRefreshToken(), isSecure);

        // 返回与单体应用一致的响应格式（包含 expiresIn）
        Map<String, Object> responseData = new HashMap<>();
        responseData.put("statusCode", 200);
        responseData.put("message", "登录成功");
        responseData.put("object", userResponse);
        responseData.put("expiresIn", authService.getAccessTokenExpiration() / 1000);
        return ResponseEntity.ok().body(responseData);
    }

    @Operation(summary = "管理员登录")
    @PostMapping("/admin/login")
    public ResponseEntity<?> adminLogin(@Valid @RequestBody LoginRequest request,
                                        HttpServletRequest httpRequest,
                                        HttpServletResponse httpResponse) {
        LoginResponse loginResponse = authService.login(request);
        Integer role = loginResponse.getRole();
        if (role == null || (role != UserRole.ADMIN.getValue() && role != UserRole.SUPER_ADMIN.getValue())) {
            throw new com.notepartner.common.exception.BusinessException("该账号不是管理员账号");
        }
        UserResponse userResponse = authService.getCurrentUser(loginResponse.getUserId());

        // 设置 HttpOnly Cookie
        boolean isSecure = httpRequest.isSecure();
        setTokenCookies(httpResponse, loginResponse.getAccessToken(), loginResponse.getRefreshToken(), isSecure);

        // 返回与单体应用一致的响应格式
        Map<String, Object> responseData = new HashMap<>();
        responseData.put("statusCode", 200);
        responseData.put("message", "登录成功");
        responseData.put("object", userResponse);
        responseData.put("expiresIn", authService.getAccessTokenExpiration() / 1000);
        return ResponseEntity.ok().body(responseData);
    }

    // ==================== 注册相关 ====================

    @Operation(summary = "用户注册")
    @RequestMapping(value = {"/register", "/signup"}, method = RequestMethod.POST)
    public R<UserResponse> register(@Valid @RequestBody RegisterRequest request) {
        return R.ok(authService.register(request));
    }

    @Operation(summary = "管理员注册")
    @PostMapping("/admin/signup")
    public R<UserResponse> adminSignUp(@Valid @RequestBody RegisterRequest request) {
        // 管理员注册，设置角色为admin
        request.setRole(UserRole.ADMIN.getValue());
        return R.ok(authService.register(request));
    }

    // ==================== Token相关 ====================

    @Operation(summary = "刷新Token")
    @PostMapping("/refresh-token")
    public ResponseEntity<?> refreshToken(
            @RequestParam(required = false) String refreshToken,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {
        // 如果请求参数中没有refreshToken，则从cookie中读取
        if (refreshToken == null || refreshToken.isEmpty()) {
            Cookie[] cookies = httpRequest.getCookies();
            if (cookies != null) {
                for (Cookie cookie : cookies) {
                    if ("refreshToken".equals(cookie.getName())) {
                        refreshToken = cookie.getValue();
                        break;
                    }
                }
            }
        }
        
        if (refreshToken == null || refreshToken.isEmpty()) {
            throw new com.notepartner.common.exception.BusinessException("Refresh token is missing or invalid");
        }
        
        LoginResponse loginResponse = authService.refreshToken(refreshToken);
        UserResponse userResponse = authService.getCurrentUser(loginResponse.getUserId());

        // 设置新的 HttpOnly Cookie
        boolean isSecure = httpRequest.isSecure();
        setTokenCookies(httpResponse, loginResponse.getAccessToken(), loginResponse.getRefreshToken(), isSecure);

        // 返回与单体应用一致的响应格式
        Map<String, Object> responseData = new HashMap<>();
        responseData.put("statusCode", 200);
        responseData.put("message", "Token刷新成功");
        responseData.put("object", userResponse);
        responseData.put("expiresIn", authService.getAccessTokenExpiration() / 1000);
        return ResponseEntity.ok().body(responseData);
    }

    @Operation(summary = "验证Token")
    @GetMapping("/validate")
    public ResponseEntity<?> validateToken(@RequestHeader("X-User-Id") Long userId) {
        // Gateway已验证JWT并注入X-User-Id，直接获取用户信息返回
        UserResponse userResponse = authService.getCurrentUser(userId);
        Map<String, Object> responseData = new HashMap<>();
        responseData.put("statusCode", 200);
        responseData.put("message", "Token有效");
        responseData.put("object", userResponse);
        return ResponseEntity.ok().body(responseData);
    }

    @Operation(summary = "获取当前访问令牌", description = "供 WebSocket 等无法使用 HttpOnly Cookie 的场景换取 JWT")
    @GetMapping("/token")
    public ResponseEntity<?> getAccessToken(HttpServletRequest request) {
        String accessToken = null;
        Cookie[] cookies = request.getCookies();
        if (cookies != null) {
            for (Cookie cookie : cookies) {
                if ("accessToken".equals(cookie.getName())) {
                    accessToken = cookie.getValue();
                    break;
                }
            }
        }
        if (accessToken == null || accessToken.isEmpty() || !authService.validateToken(accessToken)) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("statusCode", 401, "message", "未登录或令牌已过期", "object", null));
        }
        Map<String, Object> responseData = new HashMap<>();
        responseData.put("statusCode", 200);
        responseData.put("message", "获取令牌成功");
        responseData.put("object", accessToken);
        responseData.put("expiresIn", authService.getAccessTokenExpiration() / 1000);
        return ResponseEntity.ok().body(responseData);
    }

    // ==================== 退出登录 ====================

    @Operation(summary = "退出登录")
    @RequestMapping(value = "/logout", method = {RequestMethod.POST, RequestMethod.DELETE})
    public ResponseEntity<?> logout(@RequestHeader(value = "Authorization", required = false) String accessToken,
                                    HttpServletResponse httpResponse) {
        if (accessToken != null && accessToken.startsWith("Bearer ")) {
            authService.logout(accessToken.replace("Bearer ", ""));
        }

        // 清除 HttpOnly Cookie
        clearTokenCookies(httpResponse);

        Map<String, Object> responseData = new HashMap<>();
        responseData.put("statusCode", 200);
        responseData.put("message", "退出登录成功");
        responseData.put("object", true);
        return ResponseEntity.ok().body(responseData);
    }

    // ==================== 用户信息 ====================

    @Operation(summary = "获取当前用户信息")
    @GetMapping("/profile")
    public R<UserResponse> getCurrentUser(@RequestHeader("X-User-Id") Long userId) {
        return R.ok(authService.getCurrentUser(userId));
    }

    @Operation(summary = "更新个人信息")
    @PutMapping("/profile")
    public R<UserResponse> updateProfile(
            @RequestHeader("X-User-Id") Long userId,
            @RequestBody Map<String, String> updates) {
        return R.ok(authService.updateProfile(userId, updates));
    }

    @Operation(summary = "上传头像")
    @PostMapping("/avatar")
    public R<UserResponse> uploadAvatar(
            @RequestHeader("X-User-Id") Long userId,
            @RequestParam(value = "avatar", required = false) MultipartFile avatar,
            @RequestParam(value = "file", required = false) MultipartFile file) {
        MultipartFile uploadFile = avatar != null ? avatar : file;
        return R.ok(authService.uploadAvatar(userId, uploadFile));
    }

    // ==================== 密码相关 ====================

    @Operation(summary = "修改密码")
    @RequestMapping(value = "/change-password", method = {RequestMethod.POST, RequestMethod.PUT})
    public R<Void> changePassword(
            @RequestHeader("X-User-Id") Long userId,
            @RequestBody Map<String, String> request) {
        String oldPassword = request.get("oldPassword");
        String newPassword = request.get("newPassword");
        authService.changePassword(userId, oldPassword, newPassword);
        return R.ok();
    }

    @Operation(summary = "忘记密码")
    @PostMapping("/forgot")
    public R<Void> forgotPassword(@RequestParam String email) {
        authService.sendForgotPasswordCode(email);
        return R.ok();
    }

    @Operation(summary = "验证忘记密码验证码")
    @PostMapping("/verify-otp")
    public R<Boolean> verifyOtp(
            @RequestParam String email,
            @RequestParam(value = "otp", required = false) String otp,
            @RequestParam(value = "code", required = false) String code) {
        String verificationCode = otp != null ? otp : code;
        return R.ok(authService.verifyOtp(email, verificationCode));
    }

    @Operation(summary = "重置密码")
    @PostMapping("/reset-password")
    public R<Void> resetPassword(@RequestBody Map<String, String> request) {
        String email = request.get("email");
        String code = request.get("otp") != null ? request.get("otp") : request.get("code");
        String newPassword = request.get("newPassword");
        authService.resetPassword(email, code, newPassword);
        return R.ok();
    }

    // ==================== 验证码相关 ====================

    @Operation(summary = "发送注册验证码")
    @PostMapping("/send-register-code")
    public R<Void> sendRegisterCode(@RequestParam String email) {
        authService.sendRegisterCode(email);
        return R.ok();
    }

    @Operation(summary = "发送验证码")
    @PostMapping("/send-code")
    public R<Void> sendVerifyCode(@RequestParam String phone) {
        authService.sendVerifyCode(phone);
        return R.ok();
    }

    @Operation(summary = "发送修改密码验证码")
    @PostMapping("/send-password-code")
    public R<Void> sendPasswordCode(@RequestParam String email) {
        authService.sendPasswordCode(email);
        return R.ok();
    }

    // ==================== 手机绑定 ====================

    @Operation(summary = "绑定手机号")
    @PostMapping("/bind-phone")
    public R<Void> bindPhone(
            @RequestHeader("X-User-Id") Long userId,
            @RequestParam String phone,
            @RequestParam String code) {
        authService.bindPhone(userId, phone, code);
        return R.ok();
    }

    // ==================== 用户存在性检查 ====================

    @Operation(summary = "检查用户是否存在")
    @GetMapping("/exist/{email}")
    public R<Boolean> checkUserExists(@PathVariable String email) {
        return R.ok(authService.checkUserExists(email));
    }

    // ==================== Cookie 辅助方法 ====================

    /**
     * 设置 HttpOnly Cookie（与单体应用一致）
     * Cookie名称：accessToken、refreshToken
     */
    private void setTokenCookies(HttpServletResponse response, String accessToken, String refreshToken, boolean isSecure) {
        long accessMaxAge = authService.getAccessTokenExpiration() / 1000;
        long refreshMaxAge = authService.getRefreshTokenExpiration() / 1000;

        // Access Token Cookie
        String accessTokenCookie = String.format(
                "accessToken=%s; Max-Age=%d; Path=/; HttpOnly; SameSite=Lax%s",
                accessToken, accessMaxAge, isSecure ? "; Secure" : "");
        response.addHeader("Set-Cookie", accessTokenCookie);

        // Refresh Token Cookie
        String refreshTokenCookie = String.format(
                "refreshToken=%s; Max-Age=%d; Path=/; HttpOnly; SameSite=Lax%s",
                refreshToken, refreshMaxAge, isSecure ? "; Secure" : "");
        response.addHeader("Set-Cookie", refreshTokenCookie);
    }

    /**
     * 清除 HttpOnly Cookie
     */
    private void clearTokenCookies(HttpServletResponse response) {
        String clearAccessToken = "accessToken=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax";
        String clearRefreshToken = "refreshToken=; Max-Age=0; Path=/; HttpOnly; SameSite=Lax";
        response.addHeader("Set-Cookie", clearAccessToken);
        response.addHeader("Set-Cookie", clearRefreshToken);
    }
}
