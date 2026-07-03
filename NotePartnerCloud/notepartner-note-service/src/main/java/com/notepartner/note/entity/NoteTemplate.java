package com.notepartner.note.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.experimental.SuperBuilder;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;

/**
 * 笔记模板实体
 * 存储预设模板和用户自定义模板
 */
@Entity
@Table(name = "note_templates")
@Data
@NoArgsConstructor
@AllArgsConstructor
@SuperBuilder
public class NoteTemplate {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(nullable = false, name = "id")
    private Long id;

    /**
     * 模板名称
     */
    @Column(nullable = false, length = 100)
    private String name;

    /**
     * 模板描述
     */
    @Column(length = 500)
    private String description;

    /**
     * 模板内容
     */
    @Column(columnDefinition = "LONGTEXT")
    private String content;

    /**
     * 模板分类
     */
    @Column(length = 50)
    private String category;

    /**
     * 模板图标（可选）
     */
    @Column(length = 50)
    private String icon;

    /**
     * 是否为系统预设模板
     */
    @Column(nullable = false)
    @Builder.Default
    private Boolean isSystem = false;

    /**
     * 创建者ID（系统模板为null）
     */
    @Column(name = "user_id")
    private Long userId;

    /**
     * 模板使用次数
     */
    @Column(nullable = false)
    @Builder.Default
    private Long usageCount = 0L;

    /**
     * 是否启用
     */
    @Column(nullable = false)
    @Builder.Default
    private Boolean enabled = true;

    @CreationTimestamp
    @Column(updatable = false, name = "created_at")
    private LocalDateTime createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;
}
