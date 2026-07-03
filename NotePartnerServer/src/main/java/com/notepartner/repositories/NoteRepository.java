package com.notepartner.repositories;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.notepartner.entities.Note;

import org.springframework.transaction.annotation.Transactional;
import java.util.List;

@Repository
public interface NoteRepository extends JpaRepository<Note, Long> {

	@Transactional
	@Modifying
	@Query(value = "DELETE FROM note_images WHERE note_id = :noteId", nativeQuery = true)
	void deleteNoteImages(Long noteId);

	@Transactional
	@Modifying
	@Query(value = "DELETE FROM list_items WHERE common_note_id = :noteId", nativeQuery = true)
	void deleteListItems(Long noteId);

	// 步骤 5：管理端搜索 - 抓取 createdBy 避免 N+1
	@EntityGraph(attributePaths = {"createdBy"})
	Page<Note> findByTitleContaining(String title, Pageable pageable);

	// 步骤 5：仪表盘 Top5 - 抓取 createdBy 避免 N+1
	@EntityGraph(attributePaths = {"createdBy"})
	List<Note> findTop5ByOrderByCreatedAtDesc();

	// 步骤 5：管理端列表 - 覆盖 JpaRepository.findAll(Pageable) 抓取 createdBy
	@Override
	@EntityGraph(attributePaths = {"createdBy"})
	Page<Note> findAll(Pageable pageable);

	long countByCreatedAtAfter(java.time.LocalDateTime createdAt);

	@Query(value = "SELECT CAST(n.created_at AS DATE) as dt, COUNT(*) as cnt FROM note n WHERE n.created_at >= :startDate GROUP BY CAST(n.created_at AS DATE) ORDER BY dt", nativeQuery = true)
	List<Object[]> countByDateAfter(@Param("startDate") java.time.LocalDateTime startDate);

	// ========== 新增：批量操作方法（步骤 7）==========

	// 批量删除笔记（管理员）
	@Transactional
	@Modifying
	@Query(value = "DELETE FROM note WHERE id IN :noteIds", nativeQuery = true)
	void deleteAllByIdInBatch(@Param("noteIds") List<Long> noteIds);

	// 批量清理 note_images
	@Transactional
	@Modifying
	@Query(value = "DELETE FROM note_images WHERE note_id IN :noteIds", nativeQuery = true)
	void deleteImagesByNoteIdBatch(@Param("noteIds") List<Long> noteIds);

	// 批量清理 list_items
	@Transactional
	@Modifying
	@Query(value = "DELETE FROM list_items WHERE common_note_id IN :noteIds", nativeQuery = true)
	void deleteListItemsByNoteIdBatch(@Param("noteIds") List<Long> noteIds);

	// 批量清理 note_collaborator（按 noteId）
	@Transactional
	@Modifying
	@Query(value = "DELETE FROM note_collaborator WHERE note_id = :noteId", nativeQuery = true)
	void deleteAllCollaboratorsByNoteId(@Param("noteId") Long noteId);

	// 批量查询每个笔记的协作者数量，避免 N+1
	@Query("SELECT nc.id, COUNT(u) FROM Note nc LEFT JOIN nc.collaboratorList u WHERE nc.id IN :noteIds GROUP BY nc.id")
	List<Object[]> countCollaboratorsByNoteIds(@Param("noteIds") List<Long> noteIds);

	// 批量查询每个笔记的标签数量（通过 SpecificNote 中转），避免 N+1（修复 4.12）
	@Query("SELECT n.id, COUNT(DISTINCT l) FROM Note n JOIN n.specificNoteList sn JOIN sn.labelSet l WHERE n.id IN :noteIds GROUP BY n.id")
	List<Object[]> countLabelsByNoteIds(@Param("noteIds") List<Long> noteIds);

	// 批量查询每个笔记的协作者详情（避免 N+1，列表展示用）
	@Query("SELECT n.id, u FROM Note n JOIN n.collaboratorList u WHERE n.id IN :noteIds")
	List<Object[]> findCollaboratorsByNoteIds(@Param("noteIds") List<Long> noteIds);

	// 批量查询每个笔记的标签名列表（通过 SpecificNote 中转），避免 N+1
	@Query("SELECT n.id, l.id, l.labelName FROM Note n JOIN n.specificNoteList sn JOIN sn.labelSet l WHERE n.id IN :noteIds")
	List<Object[]> findLabelsByNoteIds(@Param("noteIds") List<Long> noteIds);

	// 批量查询每个笔记的 SpecificNote 的 trashed/archived 状态
	// note 表的 is_trashed/is_archived 可能与 specific_note 不同步（用户端操作只更新 SpecificNote）
	// 使用 MAX 聚合：同一笔记有多条 SpecificNote（不同用户），只要任一用户标记为 trashed/archived 即视为该状态
	@Query("SELECT sn.commonNote.id, MAX(CASE WHEN sn.isTrashed = true THEN 1 ELSE 0 END), MAX(CASE WHEN sn.isArchived = true THEN 1 ELSE 0 END) FROM SpecificNote sn WHERE sn.commonNote.id IN :noteIds GROUP BY sn.commonNote.id")
	List<Object[]> findOwnerStatusByNoteIds(@Param("noteIds") List<Long> noteIds);

	// 批量查询笔记是否有图片，避免懒加载 N+1
	@Query("SELECT n.id, CASE WHEN SIZE(n.images) > 0 THEN true ELSE false END FROM Note n WHERE n.id IN :noteIds")
	List<Object[]> hasImagesByNoteIds(@Param("noteIds") List<Long> noteIds);

	// 批量查询笔记的图片URL列表，避免懒加载 N+1
	@Query(value = "SELECT ni.note_id, ni.images FROM note_images ni WHERE ni.note_id IN :noteIds", nativeQuery = true)
	List<Object[]> findImagesByNoteIds(@Param("noteIds") List<Long> noteIds);

	// 批量查询笔记是否有清单项，避免懒加载 N+1
	@Query("SELECT n.id, CASE WHEN SIZE(n.listItems) > 0 THEN true ELSE false END FROM Note n WHERE n.id IN :noteIds")
	List<Object[]> hasListItemsByNoteIds(@Param("noteIds") List<Long> noteIds);

	// 批量查询笔记的清单项详情，避免懒加载 N+1
	@Query("SELECT n.id, li FROM Note n JOIN n.listItems li WHERE n.id IN :noteIds ORDER BY li.orderIndex")
	List<Object[]> findListItemsByNoteIds(@Param("noteIds") List<Long> noteIds);

	// ========== 管理端：回收站 & 归档 ==========
	// 注意：字段名为 isTrashed/isArchived，Spring Data JPA 按字段名解析属性，
	// 所以方法名必须使用 findByIsTrashed.../findByIsArchived...

	@EntityGraph(attributePaths = {"createdBy"})
	Page<Note> findByIsTrashedTrue(Pageable pageable);

	@EntityGraph(attributePaths = {"createdBy"})
	Page<Note> findByIsTrashedTrueAndTitleContaining(String title, Pageable pageable);

	@EntityGraph(attributePaths = {"createdBy"})
	Page<Note> findByIsArchivedTrue(Pageable pageable);

	@EntityGraph(attributePaths = {"createdBy"})
	Page<Note> findByIsArchivedTrueAndTitleContaining(String title, Pageable pageable);

	@EntityGraph(attributePaths = {"createdBy"})
	Page<Note> findByIsTrashedFalseAndIsArchivedFalse(Pageable pageable);

	@EntityGraph(attributePaths = {"createdBy"})
	Page<Note> findByIsTrashedFalseAndIsArchivedFalseAndTitleContaining(String title, Pageable pageable);

	// ========== 管理端：查询所有笔记（包括归档和回收站）==========

	// 注意：findByTitleContaining 已在 line 32 定义，无需重复

	@EntityGraph(attributePaths = {"createdBy"})
	Page<Note> findByCreatedById(Long createdById, Pageable pageable);

	@EntityGraph(attributePaths = {"createdBy"})
	Page<Note> findByTitleContainingAndCreatedById(String title, Long createdById, Pageable pageable);

	@EntityGraph(attributePaths = {"createdBy"})
	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn JOIN sn.labelSet l WHERE l.id = :labelId")
	Page<Note> findByLabelId(@Param("labelId") Long labelId, Pageable pageable);

	@EntityGraph(attributePaths = {"createdBy"})
	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn JOIN sn.labelSet l WHERE l.id = :labelId AND n.title LIKE %:keyword%")
	Page<Note> findByLabelIdAndKeyword(@Param("labelId") Long labelId, @Param("keyword") String keyword, Pageable pageable);

	// 查询所有回收站笔记（清空回收站用）
	List<Note> findByIsTrashedTrue();

	// ========== 管理端：按标签筛选 ==========

	@EntityGraph(attributePaths = {"createdBy"})
	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn JOIN sn.labelSet l WHERE l.id = :labelId AND n.isTrashed = false AND n.isArchived = false")
	Page<Note> findByLabelIdAndNotTrashedAndNotArchived(@Param("labelId") Long labelId, Pageable pageable);

	@EntityGraph(attributePaths = {"createdBy"})
	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn JOIN sn.labelSet l WHERE l.id = :labelId AND n.isTrashed = false AND n.isArchived = false AND n.title LIKE %:keyword%")
	Page<Note> findByLabelIdAndKeywordAndNotTrashedAndNotArchived(@Param("labelId") Long labelId, @Param("keyword") String keyword, Pageable pageable);

	// ========== 管理端：活跃笔记 - 按创建者筛选 ==========

	@EntityGraph(attributePaths = {"createdBy"})
	Page<Note> findByIsTrashedFalseAndIsArchivedFalseAndCreatedById(Long createdById, Pageable pageable);

	@EntityGraph(attributePaths = {"createdBy"})
	Page<Note> findByIsTrashedFalseAndIsArchivedFalseAndTitleContainingAndCreatedById(String title, Long createdById, Pageable pageable);

	// ========== 管理端：回收站 - 按创建者筛选 ==========

	@EntityGraph(attributePaths = {"createdBy"})
	Page<Note> findByIsTrashedTrueAndCreatedById(Long createdById, Pageable pageable);

	@EntityGraph(attributePaths = {"createdBy"})
	Page<Note> findByIsTrashedTrueAndTitleContainingAndCreatedById(String title, Long createdById, Pageable pageable);

	// ========== 管理端：归档 - 按创建者筛选 ==========

	@EntityGraph(attributePaths = {"createdBy"})
	Page<Note> findByIsArchivedTrueAndCreatedById(Long createdById, Pageable pageable);

	@EntityGraph(attributePaths = {"createdBy"})
	Page<Note> findByIsArchivedTrueAndTitleContainingAndCreatedById(String title, Long createdById, Pageable pageable);

	// ========== 管理端：回收站 - 按标签筛选 ==========

	@EntityGraph(attributePaths = {"createdBy"})
	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn JOIN sn.labelSet l WHERE l.id = :labelId AND n.isTrashed = true")
	Page<Note> findByLabelIdAndTrashed(@Param("labelId") Long labelId, Pageable pageable);

	@EntityGraph(attributePaths = {"createdBy"})
	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn JOIN sn.labelSet l WHERE l.id = :labelId AND n.isTrashed = true AND n.title LIKE %:keyword%")
	Page<Note> findByLabelIdAndKeywordAndTrashed(@Param("labelId") Long labelId, @Param("keyword") String keyword, Pageable pageable);

	// ========== 管理端：归档 - 按标签筛选 ==========

	@EntityGraph(attributePaths = {"createdBy"})
	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn JOIN sn.labelSet l WHERE l.id = :labelId AND n.isArchived = true")
	Page<Note> findByLabelIdAndArchived(@Param("labelId") Long labelId, Pageable pageable);

	@EntityGraph(attributePaths = {"createdBy"})
	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn JOIN sn.labelSet l WHERE l.id = :labelId AND n.isArchived = true AND n.title LIKE %:keyword%")
	Page<Note> findByLabelIdAndKeywordAndArchived(@Param("labelId") Long labelId, @Param("keyword") String keyword, Pageable pageable);

	// ========== 管理端：回收站 - 通过 SpecificNote 的 isTrashed 查询 ==========
	// 注意：note 表的 is_trashed 可能为 false，但 specific_note 表的 is_trashed 可能为 true
	// 管理端应以 specific_note 的状态为准

	@EntityGraph(attributePaths = {"createdBy"})
	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn WHERE sn.isTrashed = true")
	Page<Note> findNotesTrashedInSpecificNote(Pageable pageable);

	@EntityGraph(attributePaths = {"createdBy"})
	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn WHERE sn.isTrashed = true AND n.title LIKE %:keyword%")
	Page<Note> findNotesTrashedInSpecificNoteByKeyword(@Param("keyword") String keyword, Pageable pageable);

	@EntityGraph(attributePaths = {"createdBy"})
	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn WHERE sn.isTrashed = true AND n.createdBy.id = :createdById")
	Page<Note> findNotesTrashedInSpecificNoteByCreator(@Param("createdById") Long createdById, Pageable pageable);

	@EntityGraph(attributePaths = {"createdBy"})
	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn WHERE sn.isTrashed = true AND n.title LIKE %:keyword% AND n.createdBy.id = :createdById")
	Page<Note> findNotesTrashedInSpecificNoteByKeywordAndCreator(@Param("keyword") String keyword, @Param("createdById") Long createdById, Pageable pageable);

	@EntityGraph(attributePaths = {"createdBy"})
	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn JOIN sn.labelSet l WHERE sn.isTrashed = true AND l.id = :labelId")
	Page<Note> findNotesTrashedInSpecificNoteByLabel(@Param("labelId") Long labelId, Pageable pageable);

	@EntityGraph(attributePaths = {"createdBy"})
	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn JOIN sn.labelSet l WHERE sn.isTrashed = true AND l.id = :labelId AND n.title LIKE %:keyword%")
	Page<Note> findNotesTrashedInSpecificNoteByLabelAndKeyword(@Param("labelId") Long labelId, @Param("keyword") String keyword, Pageable pageable);

	// ========== 管理端：归档 - 通过 SpecificNote 的 isArchived 查询 ==========

	@EntityGraph(attributePaths = {"createdBy"})
	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn WHERE sn.isArchived = true")
	Page<Note> findNotesArchivedInSpecificNote(Pageable pageable);

	@EntityGraph(attributePaths = {"createdBy"})
	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn WHERE sn.isArchived = true AND n.title LIKE %:keyword%")
	Page<Note> findNotesArchivedInSpecificNoteByKeyword(@Param("keyword") String keyword, Pageable pageable);

	@EntityGraph(attributePaths = {"createdBy"})
	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn WHERE sn.isArchived = true AND n.createdBy.id = :createdById")
	Page<Note> findNotesArchivedInSpecificNoteByCreator(@Param("createdById") Long createdById, Pageable pageable);

	@EntityGraph(attributePaths = {"createdBy"})
	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn WHERE sn.isArchived = true AND n.title LIKE %:keyword% AND n.createdBy.id = :createdById")
	Page<Note> findNotesArchivedInSpecificNoteByKeywordAndCreator(@Param("keyword") String keyword, @Param("createdById") Long createdById, Pageable pageable);

	@EntityGraph(attributePaths = {"createdBy"})
	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn JOIN sn.labelSet l WHERE sn.isArchived = true AND l.id = :labelId")
	Page<Note> findNotesArchivedInSpecificNoteByLabel(@Param("labelId") Long labelId, Pageable pageable);

	@EntityGraph(attributePaths = {"createdBy"})
	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn JOIN sn.labelSet l WHERE sn.isArchived = true AND l.id = :labelId AND n.title LIKE %:keyword%")
	Page<Note> findNotesArchivedInSpecificNoteByLabelAndKeyword(@Param("labelId") Long labelId, @Param("keyword") String keyword, Pageable pageable);

}
