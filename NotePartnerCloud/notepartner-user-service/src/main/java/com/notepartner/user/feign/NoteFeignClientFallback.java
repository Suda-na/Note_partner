package com.notepartner.user.feign;

import com.notepartner.common.result.R;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

/**
 * Note Feign 客户端降级处理
 * 当 note-service 不可用时，返回默认值
 */
@Slf4j
@Component
public class NoteFeignClientFallback implements NoteFeignClient {

    @Override
    public R<Long> countByUserId(Long userId) {
        log.warn("调用 note-service 失败，触发降级，userId: {}", userId);
        // 降级返回默认值 0
        return R.ok(0L);
    }
}