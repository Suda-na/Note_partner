package com.notepartner.note.feign;

import com.notepartner.note.dto.LabelDto;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestHeader;

import java.util.List;

/**
 * 标签服务 Feign 客户端
 * 用于 note-service 调用 label-service 的 API
 */
@FeignClient(name = "notepartner-label-service", path = "/api/v1/labels", contextId = "labelClient", fallback = LabelFeignClientFallback.class)
public interface LabelFeignClient {

    /**
     * 获取用户的所有标签
     * GET /api/v1/labels/user
     */
    @GetMapping("/user")
    List<LabelDto> getLabelsByUserId(@RequestHeader("X-User-Id") Long userId);

    /**
     * 根据ID获取标签详情
     * GET /api/v1/labels/{id}
     */
    @GetMapping("/{id}")
    LabelDto getLabelById(@PathVariable("id") Long labelId);

    /**
     * 获取用户标签数量
     * GET /api/v1/labels/count
     */
    @GetMapping("/count")
    Long countByUserId(@RequestHeader("X-User-Id") Long userId);
}