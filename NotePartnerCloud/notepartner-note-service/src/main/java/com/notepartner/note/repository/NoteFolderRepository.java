package com.notepartner.note.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import com.notepartner.note.entity.NoteFolder;

@Repository
public interface NoteFolderRepository extends JpaRepository<NoteFolder, Long> {

	List<NoteFolder> findByUserIdOrderBySortOrderAsc(Long userId);

	List<NoteFolder> findByUserIdAndParentIdIsNullOrderBySortOrderAsc(Long userId);

	List<NoteFolder> findByUserIdAndParentIdOrderBySortOrderAsc(Long userId, Long parentId);

	Optional<NoteFolder> findByIdAndUserId(Long id, Long userId);

	boolean existsByIdAndUserId(Long id, Long userId);

	long countByUserIdAndParentId(Long userId, Long parentId);

	@Transactional
	@Modifying
	@Query("UPDATE NoteFolder f SET f.parentId = NULL WHERE f.parentId = :folderId")
	int clearParentIdByFolderId(@Param("folderId") Long folderId);

	@Transactional
	@Modifying
	@Query("UPDATE Note n SET n.folderId = NULL WHERE n.folderId = :folderId")
	int clearFolderIdByFolderId(@Param("folderId") Long folderId);

	@Transactional
	@Modifying
	@Query("UPDATE NoteFolder f SET f.sortOrder = f.sortOrder + 1 WHERE f.userId = :userId AND ((f.parentId IS NULL AND :parentId IS NULL) OR (f.parentId = :parentId)) AND f.sortOrder >= :startOrder")
	int shiftSortOrder(@Param("userId") Long userId, @Param("parentId") Long parentId,
			@Param("startOrder") Integer startOrder);

}
