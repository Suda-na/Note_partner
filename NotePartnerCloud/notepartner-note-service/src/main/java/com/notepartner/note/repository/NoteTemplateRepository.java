package com.notepartner.note.repository;

import com.notepartner.note.entity.NoteTemplate;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

/**
 * 笔记模板仓库
 * 支持系统模板和用户自定义模板的查询
 */
@Repository
public interface NoteTemplateRepository extends JpaRepository<NoteTemplate, Long> {

    /**
     * 获取所有系统预设模板
     */
    List<NoteTemplate> findByIsSystemTrueAndEnabledTrueOrderByCategoryAscNameAsc();

    /**
     * 获取用户自定义模板
     */
    List<NoteTemplate> findByUserIdAndEnabledTrueOrderByCreatedAtDesc(Long userId);

    /**
     * 获取所有可用模板（系统模板 + 用户模板）
     */
    @Query("SELECT t FROM NoteTemplate t WHERE t.enabled = true AND (t.isSystem = true OR t.userId = :userId) ORDER BY t.isSystem DESC, t.category ASC, t.name ASC")
    List<NoteTemplate> findAllAvailableTemplates(@Param("userId") Long userId);

    /**
     * 按分类获取模板
     */
    @Query("SELECT t FROM NoteTemplate t WHERE t.enabled = true AND t.category = :category AND (t.isSystem = true OR t.userId = :userId) ORDER BY t.isSystem DESC, t.name ASC")
    List<NoteTemplate> findByCategoryAndAvailable(@Param("category") String category, @Param("userId") Long userId);

    /**
     * 获取所有分类（去重）
     */
    @Query("SELECT DISTINCT t.category FROM NoteTemplate t WHERE t.enabled = true AND (t.isSystem = true OR t.userId = :userId) ORDER BY t.category ASC")
    List<String> findDistinctCategories(@Param("userId") Long userId);

    /**
     * 搜索模板（按名称或描述）
     */
    @Query("SELECT t FROM NoteTemplate t WHERE t.enabled = true AND (t.isSystem = true OR t.userId = :userId) AND (LOWER(t.name) LIKE LOWER(CONCAT('%', :keyword, '%')) OR LOWER(t.description) LIKE LOWER(CONCAT('%', :keyword, '%'))) ORDER BY t.isSystem DESC, t.name ASC")
    List<NoteTemplate> searchTemplates(@Param("keyword") String keyword, @Param("userId") Long userId);

    /**
     * 增加模板使用次数
     */
    @Modifying
    @Query("UPDATE NoteTemplate t SET t.usageCount = t.usageCount + 1 WHERE t.id = :id")
    void incrementUsageCount(@Param("id") Long id);

    /**
     * 获取热门模板（按使用次数排序）
     */
    @Query("SELECT t FROM NoteTemplate t WHERE t.enabled = true AND (t.isSystem = true OR t.userId = :userId) ORDER BY t.usageCount DESC, t.name ASC")
    List<NoteTemplate> findPopularTemplates(@Param("userId") Long userId, Pageable pageable);

    /**
     * 检查模板名称是否已存在（同一用户下）
     */
    boolean existsByNameAndUserIdAndEnabledTrue(String name, Long userId);

    /**
     * 检查系统模板名称是否已存在
     */
    boolean existsByNameAndIsSystemTrueAndEnabledTrue(String name);

    // ========== 管理员专用查询 ==========

    /**
     * 管理员搜索模板（跨所有用户，分页）
     */
    @Query("SELECT t FROM NoteTemplate t WHERE t.enabled = true AND (LOWER(t.name) LIKE LOWER(CONCAT('%', :keyword, '%')) OR LOWER(t.description) LIKE LOWER(CONCAT('%', :keyword, '%'))) ORDER BY t.updatedAt DESC")
    Page<NoteTemplate> searchTemplatesAdmin(@Param("keyword") String keyword, Pageable pageable);

    /**
     * 管理员按分类获取模板（分页）
     */
    Page<NoteTemplate> findByCategoryAndEnabledTrue(String category, Pageable pageable);

    /**
     * 管理员获取所有启用的模板（分页）
     */
    Page<NoteTemplate> findByEnabledTrue(Pageable pageable);

    /**
     * 检查名称在所有已启用模板中是否唯一
     */
    boolean existsByNameAndEnabledTrue(String name);

    /**
     * 统计启用的模板总数
     */
    long countByEnabledTrue();

    /**
     * 统计系统模板数量
     */
    long countByIsSystemTrueAndEnabledTrue();

    /**
     * 统计用户模板数量
     */
    long countByIsSystemFalseAndEnabledTrue();

    // ========== 管理员专用查询（支持isSystem筛选） ==========

    /**
     * 管理员获取所有系统模板（分页）
     */
    Page<NoteTemplate> findByIsSystemTrueAndEnabledTrue(Pageable pageable);

    /**
     * 管理员获取所有用户模板（分页）
     */
    Page<NoteTemplate> findByIsSystemFalseAndEnabledTrue(Pageable pageable);

    /**
     * 管理员按分类获取系统模板（分页）
     */
    Page<NoteTemplate> findByCategoryAndIsSystemTrueAndEnabledTrue(String category, Pageable pageable);

    /**
     * 管理员按分类获取用户模板（分页）
     */
    Page<NoteTemplate> findByCategoryAndIsSystemFalseAndEnabledTrue(String category, Pageable pageable);

    /**
     * 管理员搜索系统模板（分页）
     */
    @Query("SELECT t FROM NoteTemplate t WHERE t.enabled = true AND t.isSystem = true AND (LOWER(t.name) LIKE LOWER(CONCAT('%', :keyword, '%')) OR LOWER(t.description) LIKE LOWER(CONCAT('%', :keyword, '%'))) ORDER BY t.updatedAt DESC")
    Page<NoteTemplate> searchSystemTemplatesAdmin(@Param("keyword") String keyword, Pageable pageable);

    /**
     * 管理员搜索用户模板（分页）
     */
    @Query("SELECT t FROM NoteTemplate t WHERE t.enabled = true AND t.isSystem = false AND (LOWER(t.name) LIKE LOWER(CONCAT('%', :keyword, '%')) OR LOWER(t.description) LIKE LOWER(CONCAT('%', :keyword, '%'))) ORDER BY t.updatedAt DESC")
    Page<NoteTemplate> searchUserTemplatesAdmin(@Param("keyword") String keyword, Pageable pageable);
}
