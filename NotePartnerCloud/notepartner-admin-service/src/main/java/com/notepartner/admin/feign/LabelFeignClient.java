package com.notepartner.admin.feign;

import com.notepartner.common.result.R;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/**
 * 标签服务 Feign 客户端
 * 调用 notepartner-label-service 的 API
 */
@FeignClient(name = "notepartner-label-service", contextId = "adminLabelClient", fallback = LabelFeignClientFallback.class)
public interface LabelFeignClient {

    /**
     * 获取标签总数
     */
    @GetMapping("/api/v1/label/admin/count")
    R<Long> getLabelCount();

    /**
     * 获取指定用户的标签数量
     */
    @GetMapping("/api/v1/label/admin/count/user/{userId}")
    R<Long> getLabelCountByUserId(@PathVariable("userId") Long userId);

    /**
     * 获取指定用户的所有标签
     */
    @GetMapping("/api/v1/label/admin/user/{userId}")
    R<List<Map<String, Object>>> getLabelsByUserId(@PathVariable("userId") Long userId);

    /**
     * 获取所有标签（分页）
     */
    @GetMapping("/api/v1/label/admin/all")
    R<List<Map<String, Object>>> getAllLabels(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "100") int size);

    /**
     * 根据ID获取标签
     */
    @GetMapping("/api/v1/label/admin/{labelId}")
    R<Map<String, Object>> getLabelById(@PathVariable("labelId") Long labelId);

    /**
     * 检查标签名是否存在
     */
    @GetMapping("/api/v1/label/admin/exists")
    R<Boolean> existsByLabelName(
            @RequestParam("name") String name,
            @RequestParam(value = "userId", required = false) Long userId);

    /**
     * 获取标签关联的笔记数量
     */
    @GetMapping("/api/v1/label/admin/{labelId}/note-count")
    R<Long> getNoteCountByLabelId(@PathVariable("labelId") Long labelId);

    /**
     * 批量获取标签关联的笔记数量
     */
    @PostMapping("/api/v1/label/admin/note-counts")
    R<Map<Long, Long>> getNoteCountsByLabelIds(@RequestBody List<Long> labelIds);

    /**
     * 批量删除标签
     */
    @PostMapping("/api/v1/label/admin/batch-delete")
    R<Boolean> batchDeleteLabels(@RequestBody List<Long> labelIds);

    /**
     * 删除用户的所有标签
     */
    @DeleteMapping("/api/v1/label/admin/user/{userId}")
    R<Boolean> deleteLabelsByUserId(@PathVariable("userId") Long userId);

    /**
     * 创建标签
     */
    @PostMapping("/api/v1/label/admin/create")
    R<Map<String, Object>> createLabel(@RequestBody Map<String, Object> labelData);

    /**
     * 更新标签
     */
    @PutMapping("/api/v1/label/admin/{labelId}")
    R<Map<String, Object>> updateLabel(
            @PathVariable("labelId") Long labelId,
            @RequestBody Map<String, Object> labelData);
}