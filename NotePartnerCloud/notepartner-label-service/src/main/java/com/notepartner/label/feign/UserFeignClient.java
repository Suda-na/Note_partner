package com.notepartner.label.feign;

import com.notepartner.common.result.R;
import com.notepartner.label.dto.UserResponseDto;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;

/**
 * 用户服务 Feign 客户端
 * 用于 label-service 调用 user-service 的 API
 */
@FeignClient(name = "notepartner-user-service", path = "/api/v1/users", contextId = "userClient", fallback = UserFeignClientFallback.class)
public interface UserFeignClient {

    /**
     * 根据ID获取用户信息
     * GET /api/v1/users/{id}
     */
    @GetMapping("/{id}")
    R<UserResponseDto> getUserById(@PathVariable("id") Long userId);
}