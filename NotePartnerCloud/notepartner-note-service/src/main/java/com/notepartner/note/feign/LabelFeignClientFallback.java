package com.notepartner.note.feign;

import com.notepartner.common.result.R;
import com.notepartner.note.dto.LabelDto;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.util.Collections;
import java.util.List;

/**
 * Label Feign 客户端降级处理
 * 当 label-service 不可用时，返回默认值
 */
@Slf4j
@Component
public class LabelFeignClientFallback implements LabelFeignClient {

    @Override
    public List<LabelDto> getLabelsByUserId(Long userId) {
        log.warn("调用 label-service 失败，触发降级，userId: {}", userId);
        // 降级返回空列表
        return Collections.emptyList();
    }

    @Override
    public LabelDto getLabelById(Long labelId) {
        log.warn("调用 label-service 失败，触发降级，labelId: {}", labelId);
        // 降级返回 null
        return null;
    }

    @Override
    public Long countByUserId(Long userId) {
        log.warn("调用 label-service 失败，触发降级，userId: {}", userId);
        // 降级返回默认值 0
        return 0L;
    }
}