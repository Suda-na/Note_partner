package com.notepartner.note.controller;

import com.notepartner.common.result.R;
import com.notepartner.note.entity.Note;
import com.notepartner.note.entity.NoteTemplate;
import com.notepartner.note.repository.NoteRepository;
import com.notepartner.note.repository.NoteTemplateRepository;
import com.notepartner.note.repository.SpecificNoteRepository;
import com.notepartner.note.repository.UserRepository;
import com.notepartner.note.service.NoteTemplateService;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

/**
 * 笔记服务管理数据端点
 * 供 admin-service 通过 Feign 调用，提供统计数据
 */
@RestController
@RequestMapping("/api/v1/note/admin")
@RequiredArgsConstructor
public class AdminNoteDataController {

    private final NoteRepository noteRepository;
    private final NoteTemplateRepository noteTemplateRepository;
    private final SpecificNoteRepository specificNoteRepository;
    private final UserRepository userRepository;
    private final NoteTemplateService noteTemplateService;

    /**
     * 获取笔记总数
     */
    @GetMapping("/count")
    public R<Long> getNoteCount(@RequestParam(required = false) Long userId) {
        if (userId != null) {
            return R.ok(noteRepository.countByCreatedById(userId));
        }
        return R.ok(noteRepository.count());
    }

    /**
     * 获取指定标签关联的笔记数量
     */
    @GetMapping("/label/{labelId}/note-count")
    public R<Long> getNoteCountByLabelId(@PathVariable Long labelId) {
        Long count = noteRepository.countByLabelId(labelId);
        return R.ok(count != null ? count : 0L);
    }

    /**
     * 批量获取标签关联的笔记数量
     */
    @PostMapping("/label/note-counts")
    public R<Map<Long, Long>> getNoteCountsByLabelIds(@RequestBody List<Long> labelIds) {
        Map<Long, Long> counts = new HashMap<>();
        if (labelIds == null || labelIds.isEmpty()) {
            return R.ok(counts);
        }
        List<Object[]> results = noteRepository.countNotesByLabelIds(labelIds);
        for (Object[] row : results) {
            Long labelId = row[0] instanceof Number ? ((Number) row[0]).longValue() : null;
            Long count = row[1] instanceof Number ? ((Number) row[1]).longValue() : 0L;
            if (labelId != null) {
                counts.put(labelId, count);
            }
        }
        // 对于没有关联笔记的标签，补充 0
        for (Long labelId : labelIds) {
            counts.putIfAbsent(labelId, 0L);
        }
        return R.ok(counts);
    }

    /**
     * 获取今日新增笔记数
     */
    @GetMapping("/count/today-new")
    public R<Long> getTodayNewNotes() {
        LocalDateTime todayStart = LocalDate.now().atStartOfDay();
        return R.ok(noteRepository.countByCreatedAtAfter(todayStart));
    }

    /**
     * 获取最近创建的笔记
     */
    @GetMapping("/recent")
    public R<List<Map<String, Object>>> getRecentNotes(@RequestParam(defaultValue = "5") int limit) {
        List<Note> notes = noteRepository.findTop5ByOrderByCreatedAtDesc();
        if (limit > 0 && limit < notes.size()) {
            notes = notes.subList(0, limit);
        }

        // 收集创建者ID并批量查询用户名
        Set<Long> creatorIds = notes.stream()
                .map(Note::getCreatedById)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        Map<Long, String> creatorNameMap = new HashMap<>();
        if (!creatorIds.isEmpty()) {
            try {
                List<com.notepartner.note.entity.User> users = userRepository.findAllById(creatorIds);
                for (com.notepartner.note.entity.User user : users) {
                    creatorNameMap.put(user.getId(),
                            user.getFullName() != null && !user.getFullName().isBlank()
                                    ? user.getFullName() : "用户" + user.getId());
                }
            } catch (Exception e) {
                // 忽略查询失败
            }
        }

        List<Map<String, Object>> result = new ArrayList<>();
        for (Note note : notes) {
            Map<String, Object> item = new HashMap<>();
            item.put("id", note.getId());
            item.put("title", note.getTitle());
            Long creatorId = note.getCreatedById();
            item.put("createdBy", creatorNameMap.getOrDefault(creatorId, creatorId != null ? "用户" + creatorId : "未知"));
            item.put("createdAt", note.getCreatedAt());
            result.add(item);
        }
        return R.ok(result);
    }

    /**
     * 获取笔记统计数据
     */
    @GetMapping("/stats")
    public R<Map<String, Object>> getNoteStats() {
        Map<String, Object> stats = new HashMap<>();
        long totalCount = noteRepository.count();
        LocalDateTime todayStart = LocalDate.now().atStartOfDay();
        long todayNew = noteRepository.countByCreatedAtAfter(todayStart);
        
        stats.put("totalCount", totalCount);
        stats.put("todayNew", todayNew);
        stats.put("templateCount", noteTemplateRepository.countByEnabledTrue());
        
        return R.ok(stats);
    }

    /**
     * 获取每日新增笔记趋势
     */
    @GetMapping("/stats/daily-trend")
    public R<List<Map<String, Object>>> getDailyNoteTrend(@RequestParam(defaultValue = "30") int days) {
        LocalDateTime startDate = LocalDateTime.now().minusDays(days);
        List<Object[]> results = noteRepository.countByDateAfter(startDate);
        
        List<Map<String, Object>> trend = new ArrayList<>();
        for (Object[] row : results) {
            Map<String, Object> item = new HashMap<>();
            item.put("date", row[0] != null ? row[0].toString() : "");
            item.put("count", row[1] != null ? ((Number) row[1]).longValue() : 0L);
            trend.add(item);
        }
        
        return R.ok(trend);
    }

    /**
     * 获取用户行为统计
     */
    @GetMapping("/stats/user-behavior")
    public R<Map<String, Object>> getUserBehaviorStats() {
        Map<String, Object> stats = new HashMap<>();
        long totalUsers = userRepository.count();
        long totalNotes = noteRepository.count();
        
        stats.put("totalUsers", totalUsers);
        stats.put("totalNotes", totalNotes);
        stats.put("avgNotesPerUser", totalUsers > 0 ? (double) totalNotes / totalUsers : 0);
        
        return R.ok(stats);
    }

    /**
     * 获取模板总数
     */
    @GetMapping("/templates/count")
    public R<Long> getTemplateCount() {
        return R.ok(noteTemplateRepository.countByEnabledTrue());
    }

    // ==================== 模板管理（管理端） ====================

    /**
     * 获取模板列表（分页，支持搜索、分类、系统模板筛选）
     */
    @GetMapping("/templates/list")
    public R<Map<String, Object>> getTemplatesAdmin(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) Boolean isSystem) {
        PageRequest pageRequest = PageRequest.of(page, size, Sort.by("createdAt").descending());
        Page<NoteTemplate> templatePage;

        if (keyword != null && !keyword.isEmpty()) {
            if (Boolean.TRUE.equals(isSystem)) {
                templatePage = noteTemplateRepository.searchSystemTemplatesAdmin(keyword, pageRequest);
            } else if (Boolean.FALSE.equals(isSystem)) {
                templatePage = noteTemplateRepository.searchUserTemplatesAdmin(keyword, pageRequest);
            } else {
                templatePage = noteTemplateRepository.searchTemplatesAdmin(keyword, pageRequest);
            }
        } else if (category != null && !category.isEmpty()) {
            if (Boolean.TRUE.equals(isSystem)) {
                templatePage = noteTemplateRepository.findByCategoryAndIsSystemTrueAndEnabledTrue(category, pageRequest);
            } else if (Boolean.FALSE.equals(isSystem)) {
                templatePage = noteTemplateRepository.findByCategoryAndIsSystemFalseAndEnabledTrue(category, pageRequest);
            } else {
                templatePage = noteTemplateRepository.findByCategoryAndEnabledTrue(category, pageRequest);
            }
        } else if (Boolean.TRUE.equals(isSystem)) {
            templatePage = noteTemplateRepository.findByIsSystemTrueAndEnabledTrue(pageRequest);
        } else if (Boolean.FALSE.equals(isSystem)) {
            templatePage = noteTemplateRepository.findByIsSystemFalseAndEnabledTrue(pageRequest);
        } else {
            templatePage = noteTemplateRepository.findByEnabledTrue(pageRequest);
        }

        Map<String, Object> result = new HashMap<>();
        result.put("list", templatePage.getContent());
        result.put("total", templatePage.getTotalElements());
        result.put("page", page);
        result.put("size", size);
        return R.ok(result);
    }

    /**
     * 获取模板统计
     */
    @GetMapping("/templates/admin/stats")
    public R<Map<String, Object>> getTemplateStatsAdmin() {
        Map<String, Object> stats = new HashMap<>();
        stats.put("totalTemplates", noteTemplateRepository.count());
        stats.put("systemTemplates", noteTemplateRepository.countByIsSystemTrueAndEnabledTrue());
        stats.put("userTemplates", noteTemplateRepository.countByIsSystemFalseAndEnabledTrue());
        stats.put("enabledTemplates", noteTemplateRepository.countByEnabledTrue());
        return R.ok(stats);
    }

    /**
     * 获取模板详情
     */
    @GetMapping("/templates/admin/{id}")
    public R<Map<String, Object>> getTemplateAdmin(@PathVariable Long id) {
        Optional<NoteTemplate> template = noteTemplateRepository.findById(id);
        if (template.isEmpty()) {
            Map<String, Object> error = new HashMap<>();
            error.put("error", "模板不存在");
            return R.ok(error);
        }
        Map<String, Object> result = new HashMap<>();
        result.put("template", template.get());
        return R.ok(result);
    }

    /**
     * 创建模板（管理端）
     */
    @PostMapping("/templates/admin/create")
    public R<Map<String, Object>> createTemplateAdmin(@RequestBody Map<String, Object> request) {
        NoteTemplate template = new NoteTemplate();
        template.setName((String) request.get("name"));
        template.setDescription((String) request.get("description"));
        template.setContent((String) request.get("content"));
        template.setCategory((String) request.getOrDefault("category", "其他"));
        template.setIcon((String) request.getOrDefault("icon", "📝"));
        template.setIsSystem(request.get("isSystem") == null ? false : (Boolean) request.get("isSystem"));
        template.setUserId(request.get("userId") != null ? Long.valueOf(request.get("userId").toString()) : null);
        template.setUsageCount(0L);
        template.setEnabled(true);

        NoteTemplate saved = noteTemplateRepository.save(template);
        Map<String, Object> result = new HashMap<>();
        result.put("template", saved);
        return R.ok(result);
    }

    /**
     * 更新模板（管理端，可更新任何模板）
     */
    @PutMapping("/templates/admin/{id}")
    public R<Map<String, Object>> updateTemplateAdmin(@PathVariable Long id, @RequestBody Map<String, Object> request) {
        NoteTemplate template = noteTemplateRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("模板不存在"));

        if (request.containsKey("name")) template.setName((String) request.get("name"));
        if (request.containsKey("description")) template.setDescription((String) request.get("description"));
        if (request.containsKey("content")) template.setContent((String) request.get("content"));
        if (request.containsKey("category")) template.setCategory((String) request.get("category"));
        if (request.containsKey("icon")) template.setIcon((String) request.get("icon"));
        if (request.containsKey("isSystem")) template.setIsSystem((Boolean) request.get("isSystem"));
        if (request.containsKey("enabled")) template.setEnabled((Boolean) request.get("enabled"));

        NoteTemplate saved = noteTemplateRepository.save(template);
        Map<String, Object> result = new HashMap<>();
        result.put("template", saved);
        return R.ok(result);
    }

    /**
     * 删除模板（管理端，软删除）
     */
    @DeleteMapping("/templates/admin/{id}")
    public R<Void> deleteTemplateAdmin(@PathVariable Long id) {
        NoteTemplate template = noteTemplateRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("模板不存在"));
        template.setEnabled(false);
        noteTemplateRepository.save(template);
        return R.ok();
    }
}
