package com.notepartner.note.entity;

import java.time.LocalDateTime;
import org.hibernate.annotations.CreationTimestamp;
import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * 笔记版本历史实体
 * 每次编辑自动保存版本快照，支持查看历史、预览差异、一键回滚
 */
@Entity
@Table(name = "note_versions", indexes = {
    @Index(name = "idx_version_note", columnList = "note_id"),
    @Index(name = "idx_version_user", columnList = "user_id")
})
@Data
@NoArgsConstructor
public class NoteVersion {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(nullable = false)
    private Long id;

    @Column(name = "note_id", nullable = false)
    private Long noteId;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "version_number", nullable = false)
    private Integer versionNumber;

    @Column(name = "title", nullable = false, length = 200)
    private String title;

    @Column(name = "content", columnDefinition = "LONGTEXT")
    @Lob
    private String content;

    @Column(name = "change_description", length = 500)
    private String changeDescription;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    public NoteVersion(Long noteId, Long userId, Integer versionNumber, String title, String content, String changeDescription) {
        this.noteId = noteId;
        this.userId = userId;
        this.versionNumber = versionNumber;
        this.title = title;
        this.content = content;
        this.changeDescription = changeDescription;
    }
}

