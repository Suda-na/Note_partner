package com.notepartner.label.controller;

import com.notepartner.common.result.R;
import com.notepartner.label.entity.Label;
import com.notepartner.label.repository.LabelRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.web.bind.annotation.*;

import java.util.*;

/**
 * 标签服务管理数据端点
 * 供 admin-service 通过 Feign 调用，提供统计数据
 */
@RestController
@RequestMapping("/api/v1/label/admin")
@RequiredArgsConstructor
public class AdminLabelDataController {

    private final LabelRepository labelRepository;

    /**
     * 获取标签总数
     */
    @GetMapping("/count")
    public R<Long> getLabelCount() {
        return R.ok(labelRepository.count());
    }

    /**
     * 获取指定用户的标签数量
     */
    @GetMapping("/count/user/{userId}")
    public R<Long> getLabelCountByUserId(@PathVariable Long userId) {
        return R.ok(labelRepository.countByUserId(userId));
    }

    /**
     * 获取指定用户的所有标签
     */
    @GetMapping("/user/{userId}")
    public R<List<Map<String, Object>>> getLabelsByUserId(@PathVariable Long userId) {
        List<Label> labels = labelRepository.findAllByUserIdOrderByLabelName(userId);
        
        List<Map<String, Object>> result = new ArrayList<>();
        for (Label label : labels) {
            Map<String, Object> item = new HashMap<>();
            item.put("id", label.getId());
            item.put("labelName", label.getLabelName());
            item.put("userId", label.getUserId());
            item.put("isImportant", label.isImportant());
            item.put("createdAt", label.getCreatedAt());
            result.add(item);
        }
        
        return R.ok(result);
    }

    /**
     * 获取所有标签（分页）
     */
    @GetMapping("/all")
    public R<List<Map<String, Object>>> getAllLabels(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "100") int size) {
        Page<Label> labelPage = labelRepository.findAll(
                PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt")));
        
        List<Map<String, Object>> result = new ArrayList<>();
        for (Label label : labelPage.getContent()) {
            Map<String, Object> item = new HashMap<>();
            item.put("id", label.getId());
            item.put("labelName", label.getLabelName());
            item.put("userId", label.getUserId());
            item.put("isImportant", label.isImportant());
            item.put("createdAt", label.getCreatedAt());
            result.add(item);
        }
        
        return R.ok(result);
    }

    /**
     * 根据ID获取标签
     */
    @GetMapping("/{labelId}")
    public R<Map<String, Object>> getLabelById(@PathVariable Long labelId) {
        Optional<Label> labelOpt = labelRepository.findById(labelId);
        if (labelOpt.isEmpty()) {
            return R.fail("标签不存在");
        }
        
        Label label = labelOpt.get();
        Map<String, Object> item = new HashMap<>();
        item.put("id", label.getId());
        item.put("labelName", label.getLabelName());
        item.put("userId", label.getUserId());
        item.put("isImportant", label.isImportant());
        item.put("createdAt", label.getCreatedAt());
        
        return R.ok(item);
    }

    /**
     * 检查标签名是否存在
     */
    @GetMapping("/exists")
    public R<Boolean> existsByLabelName(
            @RequestParam("name") String name,
            @RequestParam(value = "userId", required = false) Long userId) {
        boolean exists;
        if (userId != null) {
            exists = labelRepository.existsByLabelNameAndUserId(name, userId);
        } else {
            exists = labelRepository.existsByLabelName(name);
        }
        return R.ok(exists);
    }

    /**
     * 获取标签关联的笔记数量
     * 注意：这是一个简化实现，实际需要跨服务查询
     */
    @GetMapping("/{labelId}/note-count")
    public R<Long> getNoteCountByLabelId(@PathVariable Long labelId) {
        // 标签服务不直接管理笔记，返回0或通过Feign调用笔记服务
        return R.ok(0L);
    }

    /**
     * 批量获取标签关联的笔记数量
     * 注意：这是一个简化实现，实际需要跨服务查询
     */
    @PostMapping("/note-counts")
    public R<Map<Long, Long>> getNoteCountsByLabelIds(@RequestBody List<Long> labelIds) {
        Map<Long, Long> counts = new HashMap<>();
        for (Long labelId : labelIds) {
            counts.put(labelId, 0L);
        }
        return R.ok(counts);
    }

    /**
     * 批量删除标签
     */
    @PostMapping("/batch-delete")
    public R<Boolean> batchDeleteLabels(@RequestBody List<Long> labelIds) {
        labelRepository.deleteAllById(labelIds);
        return R.ok(true);
    }

    /**
     * 删除用户的所有标签
     */
    @DeleteMapping("/user/{userId}")
    public R<Boolean> deleteLabelsByUserId(@PathVariable Long userId) {
        labelRepository.deleteAllByUserId(userId);
        return R.ok(true);
    }

    /**
     * 创建标签
     */
    @PostMapping("/create")
    public R<Map<String, Object>> createLabel(@RequestBody Map<String, Object> labelData) {
        Label label = new Label();
        // 兼容 admin-service 传入的 labelName 或 name
        String labelName = (String) labelData.get("labelName");
        if (labelName == null) {
            labelName = (String) labelData.get("name");
        }
        label.setLabelName(labelName);

        Object userIdObj = labelData.get("userId");
        if (userIdObj == null) {
            return R.fail("userId 不能为空");
        }
        label.setUserId(Long.valueOf(userIdObj.toString()));
        label.setImportant(labelData.get("isImportant") != null ? (Boolean) labelData.get("isImportant") : false);
        
        Label saved = labelRepository.save(label);
        
        Map<String, Object> result = new HashMap<>();
        result.put("id", saved.getId());
        result.put("labelName", saved.getLabelName());
        result.put("userId", saved.getUserId());
        result.put("isImportant", saved.isImportant());
        result.put("createdAt", saved.getCreatedAt());
        
        return R.ok(result);
    }

    /**
     * 更新标签
     */
    @PutMapping("/{labelId}")
    public R<Map<String, Object>> updateLabel(
            @PathVariable Long labelId,
            @RequestBody Map<String, Object> labelData) {
        Optional<Label> labelOpt = labelRepository.findById(labelId);
        if (labelOpt.isEmpty()) {
            return R.fail("标签不存在");
        }
        
        Label label = labelOpt.get();
        // 兼容 admin-service 传入的 labelName 或 name
        if (labelData.containsKey("labelName")) {
            label.setLabelName((String) labelData.get("labelName"));
        } else if (labelData.containsKey("name")) {
            label.setLabelName((String) labelData.get("name"));
        }
        if (labelData.containsKey("isImportant")) {
            label.setImportant((Boolean) labelData.get("isImportant"));
        }
        
        Label saved = labelRepository.save(label);
        
        Map<String, Object> result = new HashMap<>();
        result.put("id", saved.getId());
        result.put("labelName", saved.getLabelName());
        result.put("userId", saved.getUserId());
        result.put("isImportant", saved.isImportant());
        result.put("createdAt", saved.getCreatedAt());
        
        return R.ok(result);
    }
}
