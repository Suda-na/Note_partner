package com.notepartner.note.feign;

import com.notepartner.common.result.R;
import com.notepartner.note.dto.UserResponseDto;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;

import java.util.List;

/**
 * 用户服务 Feign 客户端
 * 用于 note-service 调用 user-service 的 API
 */
@FeignClient(name = "notepartner-user-service", path = "/api/v1/users", contextId = "userClient", fallback = UserFeignClientFallback.class)
public interface UserFeignClient {

    /**
     * 根据ID获取用户信息
     * GET /api/v1/users/{id}
     */
    @GetMapping("/{id}")
    R<UserResponseDto> getUserById(@PathVariable("id") Long userId);

    /**
     * 根据邮箱获取用户信息
     * GET /api/v1/users/email/{email}
     */
    @GetMapping("/email/{email}")
    R<UserResponseDto> getUserByEmail(@PathVariable("email") String email);

    /**
     * 根据多个ID批量获取用户信息
     * GET /api/v1/users/batch?ids=1,2,3
     */
    @GetMapping("/batch")
    R<List<UserResponseDto>> getUsersByIds(@RequestParam("ids") List<Long> ids);
}