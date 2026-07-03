package com.notepartner.admin.feign;

import com.notepartner.common.result.R;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Label Feign 客户端降级处理
 * 当 label-service 不可用时，返回默认值
 */
@Slf4j
@Component
public class LabelFeignClientFallback implements LabelFeignClient {

    @Override
    public R<Long> getLabelCount() {
        log.warn("调用 label-service 失败，触发降级，获取标签总数");
        return R.ok(0L);
    }

    @Override
    public R<Long> getLabelCountByUserId(Long userId) {
        log.warn("调用 label-service 失败，触发降级，获取用户标签数量，userId: {}", userId);
        return R.ok(0L);
    }

    @Override
    public R<List<Map<String, Object>>> getLabelsByUserId(Long userId) {
        log.warn("调用 label-service 失败，触发降级，userId: {}", userId);
        return R.ok(Collections.emptyList());
    }

    @Override
    public R<List<Map<String, Object>>> getAllLabels(int page, int size) {
        log.warn("调用 label-service 失败，触发降级，获取所有标签");
        return R.ok(Collections.emptyList());
    }

    @Override
    public R<Map<String, Object>> getLabelById(Long labelId) {
        log.warn("调用 label-service 失败，触发降级，labelId: {}", labelId);
        return R.fail("标签服务暂时不可用");
    }

    @Override
    public R<Boolean> existsByLabelName(String name, Long userId) {
        log.warn("调用 label-service 失败，触发降级，检查标签名是否存在: {}", name);
        return R.ok(false);
    }

    @Override
    public R<Long> getNoteCountByLabelId(Long labelId) {
        log.warn("调用 label-service 失败，触发降级，获取标签关联笔记数量: {}", labelId);
        return R.ok(0L);
    }

    @Override
    public R<Map<Long, Long>> getNoteCountsByLabelIds(List<Long> labelIds) {
        log.warn("调用 label-service 失败，触发降级，批量获取标签关联笔记数量: {}", labelIds);
        Map<Long, Long> counts = new HashMap<>();
        labelIds.forEach(id -> counts.put(id, 0L));
        return R.ok(counts);
    }

    @Override
    public R<Boolean> batchDeleteLabels(List<Long> labelIds) {
        log.warn("调用 label-service 失败，触发降级，批量删除标签: {}", labelIds);
        return R.fail("标签服务暂时不可用");
    }

    @Override
    public R<Boolean> deleteLabelsByUserId(Long userId) {
        log.warn("调用 label-service 失败，触发降级，删除用户标签: {}", userId);
        return R.fail("标签服务暂时不可用");
    }

    @Override
    public R<Map<String, Object>> createLabel(Map<String, Object> labelData) {
        log.warn("调用 label-service 失败，触发降级，创建标签: {}", labelData);
        return R.fail("标签服务暂时不可用");
    }

    @Override
    public R<Map<String, Object>> updateLabel(Long labelId, Map<String, Object> labelData) {
        log.warn("调用 label-service 失败，触发降级，更新标签: {}", labelId);
        return R.fail("标签服务暂时不可用");
    }
}