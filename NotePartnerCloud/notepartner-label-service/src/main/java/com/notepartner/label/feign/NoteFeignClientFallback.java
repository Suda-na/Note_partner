package com.notepartner.label.feign;

import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

/**
 * Note Feign 客户端降级处理
 * 当 note-service 不可用时，记录日志
 */
@Slf4j
@Component
public class NoteFeignClientFallback implements NoteFeignClient {

    @Override
    public void deleteLabelAssociations(Long labelId) {
        log.warn("调用 note-service 失败，触发降级，labelId: {}", labelId);
        // 降级：仅记录日志，不做其他处理
    }
}