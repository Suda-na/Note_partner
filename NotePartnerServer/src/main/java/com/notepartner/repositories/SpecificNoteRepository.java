package com.notepartner.repositories;

import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.notepartner.entities.Label;
import com.notepartner.entities.Note;
import com.notepartner.entities.SpecificNote;
import com.notepartner.entities.User;

import org.springframework.transaction.annotation.Transactional;

@Repository
public interface SpecificNoteRepository extends JpaRepository<SpecificNote, Long> {

	// 详情查询：fetch 所有 ManyToOne 关联（commonNote/createdBy/updatedBy/user）。
	// 注意：不能同时 fetch 多个 List（bag）集合（collaboratorList/listItems/specificNoteList），
	// Hibernate 6 会报 "Could not generate fetch" / "cannot simultaneously fetch multiple bags"。
	// 集合数据由调用方在 @Transactional 事务内懒加载（单条查询，N+1 可接受）。
	@Query("SELECT sn FROM SpecificNote sn " +
			"LEFT JOIN FETCH sn.commonNote n " +
			"LEFT JOIN FETCH sn.user " +
			"LEFT JOIN FETCH n.createdBy " +
			"LEFT JOIN FETCH n.updatedBy " +
			"WHERE sn.id = :id")
	Optional<SpecificNote> findByIdWithAllDetails(@Param("id") Long id);

	// 列表查询：只 fetch ManyToOne 关联 + labelSet（Set 类型，非 bag）。
	// 注意：不能在 EntityGraph 中同时 fetch 多个 List（bag）集合
	// （collaboratorList/specificNoteList/listItems），Hibernate 6 会报
	// "Could not generate fetch" / "cannot simultaneously fetch multiple bags"。
	// bag 集合由调用方在 @Transactional 事务内懒加载。
	@EntityGraph(attributePaths = {"commonNote", "commonNote.createdBy", "commonNote.updatedBy", "labelSet"})
	List<SpecificNote> findAllByUserAndIsTrashedFalseAndIsArchivedFalseOrderByIsPinnedDescCommonNoteUpdatedAtDesc(User user);

	@EntityGraph(attributePaths = {"commonNote", "commonNote.createdBy", "commonNote.updatedBy", "labelSet"})
	List<SpecificNote> findAllByUserOrderByCommonNoteCreatedAtDesc(User user);

	SpecificNote findByCommonNoteAndUser(Note note, User collaborator);

	// 检查用户是否已经是特定笔记的协作者（仅查找角色为 COLLABORATOR 的记录）
	SpecificNote findByCommonNoteAndUserAndRole(Note note, User user, com.notepartner.utility.Utils.Role role);

	// 直接查询 note_collaborator 联合表，判断用户是否已是该笔记的协作者
	@Query(value = "SELECT COUNT(*) FROM note_collaborator WHERE note_id = :noteId AND user_id = :userId", nativeQuery = true)
	int countCollaboratorByNoteIdAndUserId(@Param("noteId") Long noteId, @Param("userId") Long userId);

	@EntityGraph(attributePaths = {"commonNote", "commonNote.createdBy", "commonNote.updatedBy", "labelSet"})
	@Query("SELECT sn FROM SpecificNote sn JOIN sn.labelSet ls WHERE sn.user = :user AND ls = :label")
	List<SpecificNote> findByUserAndLabelOrderByCommonNoteCreatedAtDesc(@Param("user") User user,
			@Param("label") Label label);

	@EntityGraph(attributePaths = {"commonNote", "commonNote.createdBy", "commonNote.updatedBy", "labelSet"})
	List<SpecificNote> findAllByUserAndIsTrashedTrueOrderByUpdatedAtDesc(User user);

	@EntityGraph(attributePaths = {"commonNote", "commonNote.createdBy", "commonNote.updatedBy", "labelSet"})
	List<SpecificNote> findAllByUserAndIsArchivedTrueOrderByCommonNoteUpdatedAtDesc(User user);

	@EntityGraph(attributePaths = {"commonNote", "commonNote.createdBy", "commonNote.updatedBy", "labelSet"})
	List<SpecificNote> findAllByUserAndReminderNotNullOrderByCommonNoteCreatedAtDesc(User user);

	List<SpecificNote> findAllByCommonNote(Note commonNote);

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
	void deleteByCommonNoteAndUser(Note commonNote, User user);

	@Transactional
	void deleteAllByUser(User user);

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
	@Query("SELECT sn.id, l.id FROM SpecificNote sn JOIN sn.labelSet l WHERE sn.user = :user")
	List<Object[]> findNoteIdAndLabelIdByUser(@Param("user") User user);

	// 批量查询已存在的协作者 ID（步骤 9.3）
	@Query("SELECT sn.user.id FROM SpecificNote sn WHERE sn.commonNote = :note AND sn.user IN :users")
	List<Long> findUserIdsByCommonNoteAndUserIn(@Param("note") Note note, @Param("users") List<User> users);

	// ========== 步骤 6：分页查询方法 ==========
	// 修复 HHH90003004：分页查询只抓取 ManyToOne 关联，不 fetch 集合（labelSet）
	// 集合数据通过 toListDto 按需 count 或单独查询，避免笛卡尔积 + 内存分页

	@EntityGraph(attributePaths = {"commonNote", "commonNote.createdBy"})
	Page<SpecificNote> findAllByUserAndIsTrashedFalseAndIsArchivedFalseOrderByIsPinnedDescCommonNoteUpdatedAtDesc(
			User user, Pageable pageable);

	@EntityGraph(attributePaths = {"commonNote", "commonNote.createdBy"})
	Page<SpecificNote> findAllByUserAndIsTrashedTrueOrderByUpdatedAtDesc(User user, Pageable pageable);

	@EntityGraph(attributePaths = {"commonNote", "commonNote.createdBy"})
	Page<SpecificNote> findAllByUserAndIsArchivedTrueOrderByCommonNoteUpdatedAtDesc(User user, Pageable pageable);

	@EntityGraph(attributePaths = {"commonNote", "commonNote.createdBy"})
	Page<SpecificNote> findAllByUserAndReminderNotNullOrderByCommonNoteCreatedAtDesc(User user, Pageable pageable);

	@EntityGraph(attributePaths = {"commonNote", "commonNote.createdBy"})
	Page<SpecificNote> findAllByUserOrderByCommonNoteCreatedAtDesc(User user, Pageable pageable);

	// 步骤 6：按标签分页查询（使用 EXISTS 子查询避免集合 fetch）
	@EntityGraph(attributePaths = {"commonNote", "commonNote.createdBy"})
	@Query("SELECT sn FROM SpecificNote sn WHERE sn.user = :user AND EXISTS " +
			"(SELECT 1 FROM sn.labelSet l WHERE l.id = :labelId) " +
			"ORDER BY sn.commonNote.createdAt DESC")
	Page<SpecificNote> findAllByUserAndLabelId(@Param("user") User user,
			@Param("labelId") Long labelId, Pageable pageable);

	// 批量查询 label count（替代集合 fetch，避免 N+1）
	@Query("SELECT sn.id, COUNT(l) FROM SpecificNote sn LEFT JOIN sn.labelSet l " +
			"WHERE sn.id IN :ids GROUP BY sn.id")
	List<Object[]> countLabelsBySpecificNoteIds(@Param("ids") List<Long> ids);

	// 批量查询每个 SpecificNote 的标签详情（避免 N+1，列表展示用）
	@Query("SELECT sn.id, l FROM SpecificNote sn JOIN sn.labelSet l WHERE sn.id IN :ids")
	List<Object[]> findLabelsBySpecificNoteIds(@Param("ids") List<Long> ids);

	// 批量查询 collaborator count
	@Query("SELECT n.id, COUNT(c) FROM Note n LEFT JOIN n.collaboratorList c " +
			"WHERE n.id IN :ids GROUP BY n.id")
	List<Object[]> countCollaboratorsByNoteIds(@Param("ids") List<Long> ids);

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
	// 注意：SpecificNote 没有 trashedAt 字段，该字段在 Note 实体中
	@Transactional
	@Modifying
	@Query("UPDATE SpecificNote sn SET sn.isTrashed = false WHERE sn.commonNote.id IN :noteIds")
	int restoreByCommonNoteIds(@Param("noteIds") List<Long> noteIds);

	// 批量取消归档：更新 specific_note 表的 is_archived=false
	// 注意：SpecificNote 没有 archivedAt 字段，该字段在 Note 实体中
	@Transactional
	@Modifying
	@Query("UPDATE SpecificNote sn SET sn.isArchived = false WHERE sn.commonNote.id IN :noteIds")
	int unarchiveByCommonNoteIds(@Param("noteIds") List<Long> noteIds);

	// 按 commonNoteId 查询所有 SpecificNote
	@Query("SELECT sn FROM SpecificNote sn WHERE sn.commonNote.id = :noteId")
	List<SpecificNote> findByCommonNoteId(@Param("noteId") Long noteId);

	// ========== 文件夹相关查询 ==========

	// 清除指定文件夹下所有笔记的folderId（文件夹删除时使用）
	@Transactional
	@Modifying
	@Query("UPDATE SpecificNote sn SET sn.folderId = null WHERE sn.folderId = :folderId")
	int clearFolderIdByFolderId(@Param("folderId") Long folderId);

	// 按用户ID和文件夹ID分页查询笔记
	@EntityGraph(attributePaths = {"commonNote", "commonNote.createdBy"})
	Page<SpecificNote> findByUserIdAndFolderIdOrderByCommonNoteCreatedAtDesc(
			@Param("userId") Long userId, @Param("folderId") Long folderId, Pageable pageable);

	// 检查文件夹下是否有笔记
	boolean existsByUserIdAndFolderId(Long userId, Long folderId);

	// ========== 管理端文件夹支持 ==========

	// 批量查询每个笔记的 Owner SpecificNote 的 folderId（避免 N+1）
	// Owner 定义：SpecificNote.user == commonNote.createdBy
	@Query("SELECT sn.commonNote.id, sn.folderId FROM SpecificNote sn " +
			"WHERE sn.commonNote.id IN :noteIds AND sn.user = sn.commonNote.createdBy")
	List<Object[]> findOwnerFolderIdsByNoteIds(@Param("noteIds") List<Long> noteIds);

	// 查询 Owner SpecificNote 中 folderId 等于指定值的所有笔记 ID（管理端按文件夹筛选）
	@Query("SELECT sn.commonNote.id FROM SpecificNote sn " +
			"WHERE sn.user = sn.commonNote.createdBy AND sn.folderId = :folderId")
	List<Long> findOwnerNoteIdsByFolderId(@Param("folderId") Long folderId);

}
