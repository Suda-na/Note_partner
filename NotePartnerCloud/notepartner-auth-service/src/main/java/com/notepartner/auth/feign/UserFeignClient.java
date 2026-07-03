package com.notepartner.auth.feign;

import com.notepartner.common.result.R;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;

import java.util.Map;

/**
 * 用户服务Feign客户端
 * 用于auth-service调用user-service验证用户信息
 */
@FeignClient(name = "notepartner-user-service", path = "/api/v1/users", contextId = "userClient", fallback = UserFeignClientFallback.class)
public interface UserFeignClient {

    /**
     * 根据邮箱获取用户信息
     */
    @GetMapping("/email/{email}")
    R<?> getUserByEmail(@RequestParam("email") String email);

    /**
     * 验证用户密码
     */
    @PostMapping("/verify-password")
    R<?> verifyPassword(@RequestParam("email") String email, @RequestParam("password") String password);

    /**
     * 更新用户密码
     */
    @PostMapping("/update-password")
    R<?> updatePassword(@RequestParam("email") String email, @RequestParam("newPassword") String newPassword);

    /**
     * 创建用户
     */
    @PostMapping
    R<?> createUser(@RequestBody Map<String, Object> userInfo);
}
