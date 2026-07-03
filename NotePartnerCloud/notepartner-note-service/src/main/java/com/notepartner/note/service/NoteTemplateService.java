package com.notepartner.note.service;

import com.notepartner.note.entity.NoteTemplate;
import com.notepartner.note.entity.User;
import com.notepartner.note.repository.NoteTemplateRepository;
import jakarta.annotation.PostConstruct;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;

/**
 * 笔记模板服务
 * 负责模板的CRUD操作和系统模板初始化
 */
@Slf4j
@Service
public class NoteTemplateService {

    @Autowired
    private NoteTemplateRepository templateRepository;

    /**
     * 初始化系统预设模板
     */
    @PostConstruct
    @Transactional
    public void initSystemTemplates() {
        // 检查是否已有系统模板
        if (templateRepository.findByIsSystemTrueAndEnabledTrueOrderByCategoryAscNameAsc().isEmpty()) {
            log.info("初始化系统预设模板...");
            createSystemTemplates();
        }
    }

    /**
     * 创建系统预设模板
     */
    private void createSystemTemplates() {
        // 会议记录模板
        createSystemTemplate(
            "会议记录",
            "记录会议要点、决策和行动项",
            "# 会议记录\n\n## 基本信息\n- **日期**: \n- **时间**: \n- **地点**: \n- **参会人员**: \n\n## 会议主题\n\n\n## 讨论要点\n\n1. \n2. \n3. \n\n## 决策事项\n\n\n## 行动项\n| 负责人 | 任务 | 截止日期 |\n|--------|------|----------|\n| | | |\n\n## 下次会议\n- **时间**: \n- **主题**: ",
            "工作",
            "📋"
        );

        // 周报模板
        createSystemTemplate(
            "周报",
            "总结一周工作，规划下周计划",
            "# 周报\n\n## 基本信息\n- **姓名**: \n- **部门**: \n- **周期**: 第___周 (MM/DD - MM/DD)\n\n## 本周工作总结\n\n### 完成的工作\n1. \n2. \n3. \n\n### 未完成的工作\n1. \n2. \n\n## 遇到的问题与解决方案\n\n| 问题 | 解决方案 | 状态 |\n|------|----------|------|\n| | | |\n\n## 下周工作计划\n1. \n2. \n3. \n\n## 需要的支持\n\n\n## 个人感悟",
            "工作",
            "📊"
        );

        // 学习笔记模板
        createSystemTemplate(
            "学习笔记",
            "记录学习内容和心得",
            "# 学习笔记\n\n## 学习主题\n\n\n## 学习目标\n- \n- \n\n## 核心知识点\n\n### 1. \n\n\n### 2. \n\n\n### 3. \n\n\n## 代码示例\n```\n\n```\n\n## 实践练习\n\n\n## 疑问与思考\n\n\n## 参考资料\n- \n- \n\n## 学习心得\n",
            "学习",
            "📚"
        );

        // 项目计划模板
        createSystemTemplate(
            "项目计划",
            "规划项目目标、任务和时间线",
            "# 项目计划\n\n## 项目概述\n- **项目名称**: \n- **项目负责人**: \n- **开始日期**: \n- **预计完成**: \n\n## 项目背景\n\n\n## 项目目标\n1. \n2. \n3. \n\n## 项目范围\n\n### 包含内容\n- \n- \n\n### 不包含内容\n- \n- \n\n## 里程碑\n| 里程碑 | 目标日期 | 负责人 | 状态 |\n|--------|----------|--------|------|\n| | | | |\n\n## 资源需求\n\n\n## 风险评估\n| 风险 | 影响 | 可能性 | 应对措施 |\n|------|------|--------|----------|\n| | | | |\n\n## 沟通计划\n",
            "工作",
            "🎯"
        );

        // 日记模板
        createSystemTemplate(
            "日记",
            "记录每日生活和心情",
            "# 日记\n\n## 日期\n\n\n## 今日天气\n\n\n## 今日心情\n😊 😐 😢 😡 🤔\n\n## 今日记录\n\n### 上午\n\n\n### 下午\n\n\n### 晚上\n\n\n## 今日亮点\n\n\n## 今日反思\n\n\n## 明日期待\n",
            "生活",
            "📝"
        );

        // 待办清单模板
        createSystemTemplate(
            "待办清单",
            "管理待办事项和任务",
            "# 待办清单\n\n## 今日待办\n- [ ] \n- [ ] \n- [ ] \n\n## 本周待办\n- [ ] \n- [ ] \n- [ ] \n\n## 长期目标\n- [ ] \n- [ ] \n\n## 已完成\n- [x] \n\n## 备注\n",
            "生活",
            "✅"
        );

        // 阅读笔记模板
        createSystemTemplate(
            "阅读笔记",
            "记录读书心得和摘录",
            "# 阅读笔记\n\n## 书籍信息\n- **书名**: \n- **作者**: \n- **出版社**: \n- **阅读日期**: \n\n## 书籍简介\n\n\n## 核心观点\n\n1. \n2. \n3. \n\n## 精彩摘录\n\n> \n\n> \n\n## 个人感悟\n\n\n## 推荐指数\n⭐⭐⭐⭐⭐\n\n## 推荐理由\n",
            "学习",
            "📖"
        );

        log.info("系统预设模板初始化完成");
    }

    /**
     * 创建系统模板
     */
    private void createSystemTemplate(String name, String description, String content, String category, String icon) {
        NoteTemplate template = new NoteTemplate();
        template.setName(name);
        template.setDescription(description);
        template.setContent(content);
        template.setCategory(category);
        template.setIcon(icon);
        template.setIsSystem(true);
        template.setUserId(null);
        template.setUsageCount(0L);
        template.setEnabled(true);
        templateRepository.save(template);
    }

    /**
     * 获取所有可用模板（系统模板 + 用户模板）
     */
    public List<NoteTemplate> getAllAvailableTemplates(Long userId) {
        return templateRepository.findAllAvailableTemplates(userId);
    }

    /**
     * 按分类获取模板
     */
    public List<NoteTemplate> getTemplatesByCategory(String category, Long userId) {
        return templateRepository.findByCategoryAndAvailable(category, userId);
    }

    /**
     * 获取所有分类
     */
    public List<String> getAllCategories(Long userId) {
        return templateRepository.findDistinctCategories(userId);
    }

    /**
     * 搜索模板
     */
    public List<NoteTemplate> searchTemplates(String keyword, Long userId) {
        return templateRepository.searchTemplates(keyword, userId);
    }

    /**
     * 获取热门模板
     */
    public List<NoteTemplate> getPopularTemplates(Long userId, int limit) {
        return templateRepository.findPopularTemplates(userId, PageRequest.of(0, limit));
    }

    /**
     * 获取模板详情
     */
    public Optional<NoteTemplate> getTemplate(Long id) {
        return templateRepository.findById(id);
    }

    /**
     * 创建用户自定义模板
     */
    @Transactional
    public NoteTemplate createTemplate(NoteTemplate template, User user) {
        // 检查名称是否重复
        if (templateRepository.existsByNameAndUserIdAndEnabledTrue(template.getName(), user.getId())) {
            throw new IllegalArgumentException("模板名称已存在");
        }

        template.setIsSystem(false);
        template.setUserId(user.getId());
        template.setUsageCount(0L);
        template.setEnabled(true);

        return templateRepository.save(template);
    }

    /**
     * 更新用户自定义模板
     */
    @Transactional
    public NoteTemplate updateTemplate(Long id, NoteTemplate templateData, User user) {
        NoteTemplate template = templateRepository.findById(id)
            .orElseThrow(() -> new IllegalArgumentException("模板不存在"));

        // 只能更新自己的模板
        if (template.getIsSystem() || !template.getUserId().equals(user.getId())) {
            throw new IllegalArgumentException("无权更新此模板");
        }

        // 检查名称是否重复（排除自身）
        if (!template.getName().equals(templateData.getName()) && 
            templateRepository.existsByNameAndUserIdAndEnabledTrue(templateData.getName(), user.getId())) {
            throw new IllegalArgumentException("模板名称已存在");
        }

        template.setName(templateData.getName());
        template.setDescription(templateData.getDescription());
        template.setContent(templateData.getContent());
        template.setCategory(templateData.getCategory());
        template.setIcon(templateData.getIcon());

        return templateRepository.save(template);
    }

    /**
     * 删除用户自定义模板（软删除）
     */
    @Transactional
    public void deleteTemplate(Long id, User user) {
        NoteTemplate template = templateRepository.findById(id)
            .orElseThrow(() -> new IllegalArgumentException("模板不存在"));

        // 只能删除自己的模板
        if (template.getIsSystem() || !template.getUserId().equals(user.getId())) {
            throw new IllegalArgumentException("无权删除此模板");
        }

        template.setEnabled(false);
        templateRepository.save(template);
    }

    /**
     * 使用模板（增加使用次数）
     */
    @Transactional
    public void useTemplate(Long id) {
        templateRepository.incrementUsageCount(id);
    }
}
