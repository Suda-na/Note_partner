package com.notepartner.label.feign;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;

/**
 * 笔记服务 Feign 客户端
 * 用于 label-service 调用 note-service 的 API
 */
@FeignClient(name = "notepartner-note-service", path = "/api/v1", contextId = "noteClient", fallback = NoteFeignClientFallback.class)
public interface NoteFeignClient {

    /**
     * 删除标签时清理 note_label 关联
     * DELETE /api/v1/note/label/{labelId}/associations
     */
    @DeleteMapping("/note/label/{labelId}/associations")
    void deleteLabelAssociations(@PathVariable("labelId") Long labelId);
}