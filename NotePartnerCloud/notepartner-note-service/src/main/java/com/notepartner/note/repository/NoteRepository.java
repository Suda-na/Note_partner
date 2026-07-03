package com.notepartner.note.repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.notepartner.note.entity.Note;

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

	// 步骤 5：管理端搜索
	Page<Note> findByTitleContaining(String title, Pageable pageable);

	// 步骤 5：仪表盘 Top5
	List<Note> findTop5ByOrderByCreatedAtDesc();

	// 步骤 5：管理端列表
	@Override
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
	// 微服务架构下 collaboratorIds 是 @ElementCollection<Long>，使用 SIZE 函数
	@Query("SELECT n.id, SIZE(n.collaboratorIds) FROM Note n WHERE n.id IN :noteIds")
	List<Object[]> countCollaboratorsByNoteIds(@Param("noteIds") List<Long> noteIds);

	// 批量查询每个笔记的标签数量（通过 SpecificNote 中转），避免 N+1（修复 4.12）
	@Query("SELECT n.id, COUNT(DISTINCT l) FROM Note n JOIN n.specificNoteList sn JOIN sn.labelSet l WHERE n.id IN :noteIds GROUP BY n.id")
	List<Object[]> countLabelsByNoteIds(@Param("noteIds") List<Long> noteIds);

	// 按标签 ID 统计关联的笔记数量（管理端标签统计）
	@Query("SELECT COUNT(DISTINCT n) FROM Note n JOIN n.specificNoteList sn JOIN sn.labelSet l WHERE l.id = :labelId")
	Long countByLabelId(@Param("labelId") Long labelId);

	// 批量按标签 ID 统计关联的笔记数量（管理端标签统计）
	@Query("SELECT l.id, COUNT(DISTINCT n) FROM Note n JOIN n.specificNoteList sn JOIN sn.labelSet l WHERE l.id IN :labelIds GROUP BY l.id")
	List<Object[]> countNotesByLabelIds(@Param("labelIds") List<Long> labelIds);

	// 批量查询每个笔记的协作者 ID 列表（避免 N+1，列表展示用）
	// 微服务架构下 collaboratorIds 是 @ElementCollection<Long>，直接返回 ID 列表
	@Query("SELECT n.id, cid FROM Note n JOIN n.collaboratorIds cid WHERE n.id IN :noteIds")
	List<Object[]> findCollaboratorIdsByNoteIds(@Param("noteIds") List<Long> noteIds);

	// 批量查询每个笔记的标签名列表（通过 SpecificNote 中转），避免 N+1
	@Query("SELECT n.id, l.id, l.labelName FROM Note n JOIN n.specificNoteList sn JOIN sn.labelSet l WHERE n.id IN :noteIds")
	List<Object[]> findLabelsByNoteIds(@Param("noteIds") List<Long> noteIds);

	// 批量查询每个笔记的 SpecificNote 的 trashed/archived 状态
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

	Page<Note> findByIsTrashedTrue(Pageable pageable);

	Page<Note> findByIsTrashedTrueAndTitleContaining(String title, Pageable pageable);

	Page<Note> findByIsArchivedTrue(Pageable pageable);

	Page<Note> findByIsArchivedTrueAndTitleContaining(String title, Pageable pageable);

	Page<Note> findByIsTrashedFalseAndIsArchivedFalse(Pageable pageable);

	Page<Note> findByIsTrashedFalseAndIsArchivedFalseAndTitleContaining(String title, Pageable pageable);

	// ========== 用户端：按目录查询 ==========

	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn WHERE sn.userId = :userId AND n.folderId = :folderId")
	Page<Note> findByUserIdAndFolderId(@Param("userId") Long userId, @Param("folderId") Long folderId, Pageable pageable);

	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn WHERE sn.userId = :userId AND n.folderId = :folderId AND n.title LIKE %:keyword%")
	Page<Note> findByUserIdAndFolderIdAndKeyword(@Param("userId") Long userId, @Param("folderId") Long folderId,
			@Param("keyword") String keyword, Pageable pageable);

	List<Note> findByFolderId(Long folderId);

	// ========== 管理端：查询所有笔记（包括归档和回收站）==========

	// 注意：findByTitleContaining 已在 line 32 定义，无需重复

	Page<Note> findByCreatedById(Long createdById, Pageable pageable);

	long countByCreatedById(Long createdById);

	Page<Note> findByTitleContainingAndCreatedById(String title, Long createdById, Pageable pageable);

	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn JOIN sn.labelSet l WHERE l.id = :labelId")
	Page<Note> findByLabelId(@Param("labelId") Long labelId, Pageable pageable);

	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn JOIN sn.labelSet l WHERE l.id = :labelId AND n.title LIKE %:keyword%")
	Page<Note> findByLabelIdAndKeyword(@Param("labelId") Long labelId, @Param("keyword") String keyword, Pageable pageable);

	// 管理端：按标签+关键词+创建者筛选
	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn JOIN sn.labelSet l WHERE l.id = :labelId AND n.title LIKE %:keyword% AND n.createdById = :createdById")
	Page<Note> findByLabelIdAndKeywordAndCreatedById(@Param("labelId") Long labelId, @Param("keyword") String keyword, @Param("createdById") Long createdById, Pageable pageable);

	// 查询所有回收站笔记（清空回收站用）
	List<Note> findByIsTrashedTrue();

	// ========== 管理端：按标签筛选 ==========

	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn JOIN sn.labelSet l WHERE l.id = :labelId AND n.isTrashed = false AND n.isArchived = false")
	Page<Note> findByLabelIdAndNotTrashedAndNotArchived(@Param("labelId") Long labelId, Pageable pageable);

	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn JOIN sn.labelSet l WHERE l.id = :labelId AND n.isTrashed = false AND n.isArchived = false AND n.title LIKE %:keyword%")
	Page<Note> findByLabelIdAndKeywordAndNotTrashedAndNotArchived(@Param("labelId") Long labelId, @Param("keyword") String keyword, Pageable pageable);

	// ========== 管理端：活跃笔记 - 按创建者筛选 ==========

	Page<Note> findByIsTrashedFalseAndIsArchivedFalseAndCreatedById(Long createdById, Pageable pageable);

	Page<Note> findByIsTrashedFalseAndIsArchivedFalseAndTitleContainingAndCreatedById(String title, Long createdById, Pageable pageable);

	// ========== 管理端：回收站 - 按创建者筛选 ==========

	Page<Note> findByIsTrashedTrueAndCreatedById(Long createdById, Pageable pageable);

	Page<Note> findByIsTrashedTrueAndTitleContainingAndCreatedById(String title, Long createdById, Pageable pageable);

	// ========== 管理端：归档 - 按创建者筛选 ==========

	Page<Note> findByIsArchivedTrueAndCreatedById(Long createdById, Pageable pageable);

	Page<Note> findByIsArchivedTrueAndTitleContainingAndCreatedById(String title, Long createdById, Pageable pageable);

	// ========== 管理端：回收站 - 按标签筛选 ==========

	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn JOIN sn.labelSet l WHERE l.id = :labelId AND n.isTrashed = true")
	Page<Note> findByLabelIdAndTrashed(@Param("labelId") Long labelId, Pageable pageable);

	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn JOIN sn.labelSet l WHERE l.id = :labelId AND n.isTrashed = true AND n.title LIKE %:keyword%")
	Page<Note> findByLabelIdAndKeywordAndTrashed(@Param("labelId") Long labelId, @Param("keyword") String keyword, Pageable pageable);

	// ========== 管理端：归档 - 按标签筛选 ==========

	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn JOIN sn.labelSet l WHERE l.id = :labelId AND n.isArchived = true")
	Page<Note> findByLabelIdAndArchived(@Param("labelId") Long labelId, Pageable pageable);

	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn JOIN sn.labelSet l WHERE l.id = :labelId AND n.isArchived = true AND n.title LIKE %:keyword%")
	Page<Note> findByLabelIdAndKeywordAndArchived(@Param("labelId") Long labelId, @Param("keyword") String keyword, Pageable pageable);

	// ========== 管理端：回收站 - 通过 SpecificNote 的 isTrashed 查询 ==========

	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn WHERE sn.isTrashed = true")
	Page<Note> findNotesTrashedInSpecificNote(Pageable pageable);

	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn WHERE sn.isTrashed = true AND n.title LIKE %:keyword%")
	Page<Note> findNotesTrashedInSpecificNoteByKeyword(@Param("keyword") String keyword, Pageable pageable);

	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn WHERE sn.isTrashed = true AND n.createdById = :createdById")
	Page<Note> findNotesTrashedInSpecificNoteByCreator(@Param("createdById") Long createdById, Pageable pageable);

	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn WHERE sn.isTrashed = true AND n.title LIKE %:keyword% AND n.createdById = :createdById")
	Page<Note> findNotesTrashedInSpecificNoteByKeywordAndCreator(@Param("keyword") String keyword, @Param("createdById") Long createdById, Pageable pageable);

	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn JOIN sn.labelSet l WHERE sn.isTrashed = true AND l.id = :labelId")
	Page<Note> findNotesTrashedInSpecificNoteByLabel(@Param("labelId") Long labelId, Pageable pageable);

	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn JOIN sn.labelSet l WHERE sn.isTrashed = true AND l.id = :labelId AND n.title LIKE %:keyword%")
	Page<Note> findNotesTrashedInSpecificNoteByLabelAndKeyword(@Param("labelId") Long labelId, @Param("keyword") String keyword, Pageable pageable);

	// ========== 管理端：归档 - 通过 SpecificNote 的 isArchived 查询 ==========

	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn WHERE sn.isArchived = true")
	Page<Note> findNotesArchivedInSpecificNote(Pageable pageable);

	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn WHERE sn.isArchived = true AND n.title LIKE %:keyword%")
	Page<Note> findNotesArchivedInSpecificNoteByKeyword(@Param("keyword") String keyword, Pageable pageable);

	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn WHERE sn.isArchived = true AND n.createdById = :createdById")
	Page<Note> findNotesArchivedInSpecificNoteByCreator(@Param("createdById") Long createdById, Pageable pageable);

	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn WHERE sn.isArchived = true AND n.title LIKE %:keyword% AND n.createdById = :createdById")
	Page<Note> findNotesArchivedInSpecificNoteByKeywordAndCreator(@Param("keyword") String keyword, @Param("createdById") Long createdById, Pageable pageable);

	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn JOIN sn.labelSet l WHERE sn.isArchived = true AND l.id = :labelId")
	Page<Note> findNotesArchivedInSpecificNoteByLabel(@Param("labelId") Long labelId, Pageable pageable);

	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn JOIN sn.labelSet l WHERE sn.isArchived = true AND l.id = :labelId AND n.title LIKE %:keyword%")
	Page<Note> findNotesArchivedInSpecificNoteByLabelAndKeyword(@Param("labelId") Long labelId, @Param("keyword") String keyword, Pageable pageable);

	// ========== 管理端：按目录筛选 ==========

	Page<Note> findByFolderId(Long folderId, Pageable pageable);

	Page<Note> findByFolderIdAndTitleContaining(Long folderId, String title, Pageable pageable);

	Page<Note> findByFolderIdAndCreatedById(Long folderId, Long createdById, Pageable pageable);

	Page<Note> findByFolderIdAndTitleContainingAndCreatedById(Long folderId, String title, Long createdById, Pageable pageable);

	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn JOIN sn.labelSet l WHERE n.folderId = :folderId AND l.id = :labelId")
	Page<Note> findByFolderIdAndLabelId(@Param("folderId") Long folderId, @Param("labelId") Long labelId, Pageable pageable);

	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn JOIN sn.labelSet l WHERE n.folderId = :folderId AND l.id = :labelId AND n.title LIKE %:keyword%")
	Page<Note> findByFolderIdAndLabelIdAndKeyword(@Param("folderId") Long folderId, @Param("labelId") Long labelId,
			@Param("keyword") String keyword, Pageable pageable);

	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn JOIN sn.labelSet l WHERE n.folderId = :folderId AND l.id = :labelId AND n.title LIKE %:keyword% AND n.createdById = :createdById")
	Page<Note> findByFolderIdAndLabelIdAndKeywordAndCreatedById(@Param("folderId") Long folderId,
			@Param("labelId") Long labelId, @Param("keyword") String keyword,
			@Param("createdById") Long createdById, Pageable pageable);

	// 活跃笔记 + 目录
	Page<Note> findByFolderIdAndIsTrashedFalseAndIsArchivedFalse(Long folderId, Pageable pageable);

	Page<Note> findByFolderIdAndIsTrashedFalseAndIsArchivedFalseAndTitleContaining(Long folderId, String title,
			Pageable pageable);

	Page<Note> findByFolderIdAndIsTrashedFalseAndIsArchivedFalseAndCreatedById(Long folderId, Long createdById,
			Pageable pageable);

	Page<Note> findByFolderIdAndIsTrashedFalseAndIsArchivedFalseAndTitleContainingAndCreatedById(Long folderId,
			String title, Long createdById, Pageable pageable);

	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn JOIN sn.labelSet l WHERE n.folderId = :folderId AND n.isTrashed = false AND n.isArchived = false AND l.id = :labelId")
	Page<Note> findByFolderIdAndLabelIdAndNotTrashedAndNotArchived(@Param("folderId") Long folderId,
			@Param("labelId") Long labelId, Pageable pageable);

	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn JOIN sn.labelSet l WHERE n.folderId = :folderId AND n.isTrashed = false AND n.isArchived = false AND l.id = :labelId AND n.title LIKE %:keyword%")
	Page<Note> findByFolderIdAndLabelIdAndKeywordAndNotTrashedAndNotArchived(@Param("folderId") Long folderId,
			@Param("labelId") Long labelId, @Param("keyword") String keyword, Pageable pageable);

	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn JOIN sn.labelSet l WHERE n.folderId = :folderId AND n.isTrashed = false AND n.isArchived = false AND l.id = :labelId AND n.title LIKE %:keyword% AND n.createdById = :createdById")
	Page<Note> findByFolderIdAndLabelIdAndKeywordAndNotTrashedAndNotArchivedAndCreatedById(
			@Param("folderId") Long folderId, @Param("labelId") Long labelId, @Param("keyword") String keyword,
			@Param("createdById") Long createdById, Pageable pageable);

	// 回收站 + 目录
	Page<Note> findByFolderIdAndIsTrashedTrue(Long folderId, Pageable pageable);

	Page<Note> findByFolderIdAndIsTrashedTrueAndTitleContaining(Long folderId, String title, Pageable pageable);

	Page<Note> findByFolderIdAndIsTrashedTrueAndCreatedById(Long folderId, Long createdById, Pageable pageable);

	Page<Note> findByFolderIdAndIsTrashedTrueAndTitleContainingAndCreatedById(Long folderId, String title,
			Long createdById, Pageable pageable);

	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn JOIN sn.labelSet l WHERE n.folderId = :folderId AND n.isTrashed = true AND l.id = :labelId")
	Page<Note> findByFolderIdAndLabelIdAndTrashed(@Param("folderId") Long folderId, @Param("labelId") Long labelId,
			Pageable pageable);

	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn JOIN sn.labelSet l WHERE n.folderId = :folderId AND n.isTrashed = true AND l.id = :labelId AND n.title LIKE %:keyword%")
	Page<Note> findByFolderIdAndLabelIdAndKeywordAndTrashed(@Param("folderId") Long folderId,
			@Param("labelId") Long labelId, @Param("keyword") String keyword, Pageable pageable);

	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn JOIN sn.labelSet l WHERE n.folderId = :folderId AND n.isTrashed = true AND l.id = :labelId AND n.title LIKE %:keyword% AND n.createdById = :createdById")
	Page<Note> findByFolderIdAndLabelIdAndKeywordAndTrashedAndCreatedById(@Param("folderId") Long folderId,
			@Param("labelId") Long labelId, @Param("keyword") String keyword,
			@Param("createdById") Long createdById, Pageable pageable);

	// 归档 + 目录（以 specific_note.is_archived 为准）
	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn WHERE n.folderId = :folderId AND sn.isArchived = true")
	Page<Note> findByFolderIdAndArchivedInSpecificNote(@Param("folderId") Long folderId, Pageable pageable);

	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn WHERE n.folderId = :folderId AND sn.isArchived = true AND n.title LIKE %:keyword%")
	Page<Note> findByFolderIdAndArchivedInSpecificNoteByKeyword(@Param("folderId") Long folderId,
			@Param("keyword") String keyword, Pageable pageable);

	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn WHERE n.folderId = :folderId AND sn.isArchived = true AND n.createdById = :createdById")
	Page<Note> findByFolderIdAndArchivedInSpecificNoteByCreator(@Param("folderId") Long folderId,
			@Param("createdById") Long createdById, Pageable pageable);

	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn WHERE n.folderId = :folderId AND sn.isArchived = true AND n.title LIKE %:keyword% AND n.createdById = :createdById")
	Page<Note> findByFolderIdAndArchivedInSpecificNoteByKeywordAndCreator(@Param("folderId") Long folderId,
			@Param("keyword") String keyword, @Param("createdById") Long createdById, Pageable pageable);

	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn JOIN sn.labelSet l WHERE n.folderId = :folderId AND sn.isArchived = true AND l.id = :labelId")
	Page<Note> findByFolderIdAndArchivedInSpecificNoteByLabel(@Param("folderId") Long folderId,
			@Param("labelId") Long labelId, Pageable pageable);

	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn JOIN sn.labelSet l WHERE n.folderId = :folderId AND sn.isArchived = true AND l.id = :labelId AND n.title LIKE %:keyword%")
	Page<Note> findByFolderIdAndArchivedInSpecificNoteByLabelAndKeyword(@Param("folderId") Long folderId,
			@Param("labelId") Long labelId, @Param("keyword") String keyword, Pageable pageable);

	@Query("SELECT DISTINCT n FROM Note n JOIN n.specificNoteList sn JOIN sn.labelSet l WHERE n.folderId = :folderId AND sn.isArchived = true AND l.id = :labelId AND n.title LIKE %:keyword% AND n.createdById = :createdById")
	Page<Note> findByFolderIdAndArchivedInSpecificNoteByLabelAndKeywordAndCreator(@Param("folderId") Long folderId,
			@Param("labelId") Long labelId, @Param("keyword") String keyword,
			@Param("createdById") Long createdById, Pageable pageable);

}
