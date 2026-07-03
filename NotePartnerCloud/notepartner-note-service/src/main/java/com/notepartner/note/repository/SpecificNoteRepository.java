package com.notepartner.note.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.notepartner.note.entity.Label;
import com.notepartner.note.entity.Note;
import com.notepartner.note.entity.SpecificNote;

import org.springframework.transaction.annotation.Transactional;

@Repository
public interface SpecificNoteRepository extends JpaRepository<SpecificNote, Long> {

	// 详情查询：只 fetch ManyToOne 关联（commonNote）。
	// 注意：不能同时 fetch 多个 List（bag）集合（labelSet/listItems/specificNoteList），
	// Hibernate 6 会报 "Could not generate fetch" / "cannot simultaneously fetch multiple bags"。
	// 微服务架构下，createdById/updatedById/userId 为 Long 字段，无需 JOIN FETCH User 实体。
	@Query("SELECT sn FROM SpecificNote sn " +
			"LEFT JOIN FETCH sn.commonNote " +
			"WHERE sn.id = :id")
	Optional<SpecificNote> findByIdWithAllDetails(@Param("id") Long id);

	// 列表查询：只 fetch ManyToOne 关联（commonNote）+ labelSet（Set 类型，非 bag）。
	// 微服务架构下，createdById/updatedById 为 Long 字段，无需 JOIN FETCH User 实体。
	// bag 集合（listItems/specificNoteList）由调用方在 @Transactional 事务内懒加载。
	List<SpecificNote> findAllByUserIdAndIsTrashedFalseAndIsArchivedFalseOrderByIsPinnedDescCommonNoteUpdatedAtDesc(Long userId);

	List<SpecificNote> findAllByUserIdOrderByCommonNoteCreatedAtDesc(Long userId);

	// 按 commonNoteId 和 userId 查询 SpecificNote
	SpecificNote findByCommonNoteIdAndUserId(Long commonNoteId, Long userId);

	// 按 commonNoteId、userId 和 role 查询 SpecificNote
	SpecificNote findByCommonNoteIdAndUserIdAndRole(Long commonNoteId, Long userId, com.notepartner.note.utility.Utils.Role role);

	// 直接查询 note_collaborator 联合表，判断用户是否已是该笔记的协作者
	@Query(value = "SELECT COUNT(*) FROM note_collaborator WHERE note_id = :noteId AND user_id = :userId", nativeQuery = true)
	int countCollaboratorByNoteIdAndUserId(@Param("noteId") Long noteId, @Param("userId") Long userId);

	// 按 userId 和 labelId 查询（通过 note_label 关联表）
	@Query("SELECT sn FROM SpecificNote sn JOIN sn.labelSet ls WHERE sn.userId = :userId AND ls.id = :labelId")
	List<SpecificNote> findByUserIdAndLabelId(@Param("userId") Long userId, @Param("labelId") Long labelId);

	List<SpecificNote> findAllByUserIdAndIsTrashedTrueOrderByUpdatedAtDesc(Long userId);

	List<SpecificNote> findAllByUserIdAndIsArchivedTrueOrderByCommonNoteUpdatedAtDesc(Long userId);

	List<SpecificNote> findAllByUserIdAndReminderNotNullOrderByCommonNoteCreatedAtDesc(Long userId);

	List<SpecificNote> findAllByCommonNoteId(Long commonNoteId);

	@Transactional
	@Modifying
	@Query(value = "DELETE from specific_note WHERE common_note_id = :commonNoteId and user_id = :userId", nativeQuery = true)
	void deleteByCommonNoteIdAndUserId(@Param("commonNoteId") Long commonNoteId, @Param("userId") Long userId);

	@Transactional
	@Modifying
	@Query(value = "DELETE from note_label WHERE label_id = :labelId", nativeQuery = true)
	int deleteLabelsFromLabelNote(@Param("labelId") Long labelId);

	@Transactional
	@Modifying
	@Query(value = "DELETE from note_label WHERE note_id = :noteId", nativeQuery = true)
	void deleteAllByNoteId(@Param("noteId") Long noteId);

	@Transactional
	@Modifying
	@Query(value = "DELETE from note_collaborator WHERE user_id = :userId and note_id = :noteId ", nativeQuery = true)
	void deleteCollaboratorByUserIdAndCommonNoteId(@Param("userId") Long userId, @Param("noteId") Long noteId);

	@Transactional
	void deleteAllByUserId(Long userId);

	// ========== 新增：批量操作方法（步骤 7）==========

	// 批量清理 note_label（按 noteId 列表）
	@Transactional
	@Modifying
	@Query(value = "DELETE FROM note_label WHERE note_id IN :noteIds", nativeQuery = true)
	void deleteLabelsFromLabelNoteBatch(@Param("noteIds") List<Long> noteIds);

	// 批量清理 note_label（按 labelId 列表）
	@Transactional
	@Modifying
	@Query(value = "DELETE FROM note_label WHERE label_id IN :labelIds", nativeQuery = true)
	void deleteLabelsByLabelIdBatch(@Param("labelIds") List<Long> labelIds);

	// 批量删除 SpecificNote（按 id 列表）
	@Transactional
	@Modifying
	@Query("DELETE FROM SpecificNote sn WHERE sn.id IN :ids")
	void deleteAllByIdInBatch(@Param("ids") List<Long> ids);

	// 批量清理 note_collaborator（按 userId）
	@Transactional
	@Modifying
	@Query(value = "DELETE FROM note_collaborator WHERE user_id = :userId", nativeQuery = true)
	void deleteAllCollaboratorsByUserId(@Param("userId") Long userId);

	// 批量清理 note_collaborator（按 noteId 列表）
	@Transactional
	@Modifying
	@Query(value = "DELETE FROM note_collaborator WHERE note_id IN :noteIds", nativeQuery = true)
	void deleteAllCollaboratorsByNoteIdIn(@Param("noteIds") List<Long> noteIds);

	// 按 commonNoteId 列表查询所有 SpecificNote
	@Query("SELECT sn FROM SpecificNote sn WHERE sn.commonNote.id IN :noteIds")
	List<SpecificNote> findAllByCommonNoteIdIn(@Param("noteIds") List<Long> noteIds);

	// 单条 JPQL 查询替代内存 O(n×m) 计算（步骤 7）
	@Query("SELECT sn.id, l.id FROM SpecificNote sn JOIN sn.labelSet l WHERE sn.userId = :userId")
	List<Object[]> findNoteIdAndLabelIdByUserId(@Param("userId") Long userId);

	// 批量查询已存在的协作者 ID（步骤 9.3）
	@Query("SELECT sn.userId FROM SpecificNote sn WHERE sn.commonNote.id = :noteId AND sn.userId IN :userIds")
	List<Long> findUserIdsByCommonNoteIdAndUserIds(@Param("noteId") Long noteId, @Param("userIds") List<Long> userIds);

	// ========== 步骤 6：分页查询方法 ==========
	// 修复 HHH90003004：分页查询只抓取 ManyToOne 关联，不 fetch 集合（labelSet）
	// 集合数据通过 toListDto 按需 count 或单独查询，避免笛卡尔积 + 内存分页

	Page<SpecificNote> findAllByUserIdAndIsTrashedFalseAndIsArchivedFalseOrderByIsPinnedDescCommonNoteUpdatedAtDesc(
			Long userId, Pageable pageable);

	Page<SpecificNote> findAllByUserIdAndIsTrashedTrueOrderByUpdatedAtDesc(Long userId, Pageable pageable);

	Page<SpecificNote> findAllByUserIdAndIsArchivedTrueOrderByCommonNoteUpdatedAtDesc(Long userId, Pageable pageable);

	Page<SpecificNote> findAllByUserIdAndReminderNotNullOrderByCommonNoteCreatedAtDesc(Long userId, Pageable pageable);

	Page<SpecificNote> findAllByUserIdOrderByCommonNoteCreatedAtDesc(Long userId, Pageable pageable);

	// 步骤 6：按标签分页查询（使用 EXISTS 子查询避免集合 fetch）
	@Query("SELECT sn FROM SpecificNote sn WHERE sn.userId = :userId AND EXISTS " +
			"(SELECT 1 FROM sn.labelSet l WHERE l.id = :labelId) " +
			"ORDER BY sn.commonNote.createdAt DESC")
	Page<SpecificNote> findAllByUserIdAndLabelId(@Param("userId") Long userId,
			@Param("labelId") Long labelId, Pageable pageable);

	// 批量查询 label count（替代集合 fetch，避免 N+1）
	@Query("SELECT sn.id, COUNT(l) FROM SpecificNote sn LEFT JOIN sn.labelSet l " +
			"WHERE sn.id IN :ids GROUP BY sn.id")
	List<Object[]> countLabelsBySpecificNoteIds(@Param("ids") List<Long> ids);

	// 批量查询每个 SpecificNote 的标签详情（避免 N+1，列表展示用）
	@Query("SELECT sn.id, l FROM SpecificNote sn JOIN sn.labelSet l WHERE sn.id IN :ids")
	List<Object[]> findLabelsBySpecificNoteIds(@Param("ids") List<Long> ids);

	// ========== 管理端：批量操作（移入回收站/归档/恢复/取消归档）==========

	// 批量移入回收站：更新 specific_note 表的 is_trashed=true，同时清除归档状态
	@Transactional
	@Modifying
	@Query("UPDATE SpecificNote sn SET sn.isTrashed = true, sn.isArchived = false WHERE sn.commonNote.id IN :noteIds")
	int trashByCommonNoteIds(@Param("noteIds") List<Long> noteIds);

	// 批量归档：更新 specific_note 表的 is_archived=true，同时清除回收站状态
	@Transactional
	@Modifying
	@Query("UPDATE SpecificNote sn SET sn.isArchived = true, sn.isTrashed = false WHERE sn.commonNote.id IN :noteIds")
	int archiveByCommonNoteIds(@Param("noteIds") List<Long> noteIds);

	// 批量恢复：更新 specific_note 表的 is_trashed=false
	@Transactional
	@Modifying
	@Query("UPDATE SpecificNote sn SET sn.isTrashed = false WHERE sn.commonNote.id IN :noteIds")
	int restoreByCommonNoteIds(@Param("noteIds") List<Long> noteIds);

	// 批量取消归档：更新 specific_note 表的 is_archived=false
	@Transactional
	@Modifying
	@Query("UPDATE SpecificNote sn SET sn.isArchived = false WHERE sn.commonNote.id IN :noteIds")
	int unarchiveByCommonNoteIds(@Param("noteIds") List<Long> noteIds);

	// 按 commonNoteId 查询所有 SpecificNote
	@Query("SELECT sn FROM SpecificNote sn WHERE sn.commonNote.id = :noteId")
	List<SpecificNote> findByCommonNoteId(@Param("noteId") Long noteId);

}
