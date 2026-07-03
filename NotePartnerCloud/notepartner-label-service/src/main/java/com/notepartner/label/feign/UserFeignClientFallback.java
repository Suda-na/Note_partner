package com.notepartner.label.feign;

import com.notepartner.common.result.R;
import com.notepartner.label.dto.UserResponseDto;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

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
}