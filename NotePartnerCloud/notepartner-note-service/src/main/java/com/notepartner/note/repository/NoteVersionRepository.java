package com.notepartner.note.repository;

import com.notepartner.note.entity.NoteVersion;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Optional;

/**
 * 笔记版本历史仓库
 * 支持按笔记ID分页查询版本历史，获取最新版本号
 */
@Repository
public interface NoteVersionRepository extends JpaRepository<NoteVersion, Long> {

    /**
     * 按笔记ID分页查询版本历史（按版本号降序）
     */
    Page<NoteVersion> findByNoteIdOrderByVersionNumberDesc(Long noteId, Pageable pageable);

    /**
     * 获取指定笔记的最新版本
     */
    Optional<NoteVersion> findTopByNoteIdOrderByVersionNumberDesc(Long noteId);

    /**
     * 获取指定笔记的最新版本号
     */
    @Query("SELECT COALESCE(MAX(v.versionNumber), 0) FROM NoteVersion v WHERE v.noteId = :noteId")
    Integer findMaxVersionNumberByNoteId(@Param("noteId") Long noteId);

    /**
     * 获取指定笔记的特定版本
     */
    Optional<NoteVersion> findByNoteIdAndVersionNumber(Long noteId, Integer versionNumber);

    /**
     * 统计指定笔记的版本数量
     */
    long countByNoteId(Long noteId);
}

