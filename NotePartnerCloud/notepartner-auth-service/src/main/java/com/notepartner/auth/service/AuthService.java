package com.notepartner.auth.service;

import com.notepartner.auth.dto.LoginRequest;
import com.notepartner.auth.dto.LoginResponse;
import com.notepartner.auth.dto.RegisterRequest;
import com.notepartner.auth.dto.UserResponse;
import org.springframework.web.multipart.MultipartFile;

import java.util.Map;

/**
 * 认证服务接口 - 兼容单体应用所有功能
 */
public interface AuthService {

    /**
     * 用户登录
     */
    LoginResponse login(LoginRequest request);

    /**
     * 用户注册
     */
    UserResponse register(RegisterRequest request);

    /**
     * 刷新Token
     */
    LoginResponse refreshToken(String refreshToken);

    /**
     * 退出登录
     */
    void logout(String accessToken);

    /**
     * 获取当前用户信息
     */
    UserResponse getCurrentUser(Long userId);

    /**
     * 更新个人信息
     */
    UserResponse updateProfile(Long userId, Map<String, String> updates);

    /**
     * 上传头像
     */
    UserResponse uploadAvatar(Long userId, MultipartFile file);

    /**
     * 修改密码
     */
    void changePassword(Long userId, String oldPassword, String newPassword);

    /**
     * 绑定手机号
     */
    void bindPhone(Long userId, String phone, String code);

    /**
     * 发送验证码
     */
    void sendVerifyCode(String phone);

    /**
     * 验证Token有效性
     */
    boolean validateToken(String token);

    /**
     * 发送忘记密码验证码
     */
    void sendForgotPasswordCode(String email);

    /**
     * 验证忘记密码验证码
     */
    boolean verifyOtp(String email, String code);

    /**
     * 重置密码
     */
    void resetPassword(String email, String code, String newPassword);

    /**
     * 发送注册验证码
     */
    void sendRegisterCode(String email);

    /**
     * 发送修改密码验证码
     */
    void sendPasswordCode(String email);

    /**
     * 检查用户是否存在
     */
    boolean checkUserExists(String email);

    /**
     * 获取访问令牌过期时间（毫秒）
     */
    long getAccessTokenExpiration();

    /**
     * 获取刷新令牌过期时间（毫秒）
     */
    long getRefreshTokenExpiration();
}
