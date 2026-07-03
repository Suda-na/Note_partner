package com.notepartner.note.feign;

import com.notepartner.common.result.R;
import com.notepartner.note.dto.UserResponseDto;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.util.Collections;
import java.util.List;

/**
 * User Feign 客户端降级处理
 * 当 user-service 不可用时，返回默认值
 */
@Slf4j
@Component
public class UserFeignClientFallback implements UserFeignClient {

    @Override
    public R<UserResponseDto> getUserById(Long userId) {
        log.warn("调用 user-service 失败，触发降级，userId: {}", userId);
        // 降级返回失败响应
        return R.fail("用户服务不可用");
    }

    @Override
    public R<UserResponseDto> getUserByEmail(String email) {
        log.warn("调用 user-service 失败，触发降级，email: {}", email);
        // 降级返回失败响应
        return R.fail("用户服务不可用");
    }

    @Override
    public R<List<UserResponseDto>> getUsersByIds(List<Long> ids) {
        log.warn("调用 user-service 失败，触发降级，userIds: {}", ids);
        // 降级返回失败响应
        return R.fail("用户服务不可用");
    }
}