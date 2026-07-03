package com.notepartner.note.repository;

import java.util.Collection;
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

import com.notepartner.note.entity.Label;
import com.notepartner.note.entity.User;

import org.springframework.transaction.annotation.Transactional;

import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

@Repository
public interface LabelRepository extends JpaRepository<Label, Long>, JpaSpecificationExecutor<Label> {

	Optional<Label> findByIdAndUser(Long id, User user);

	List<Label> findAllByUserOrderByLabelName(User user);

	boolean existsByLabelNameAndUser(String labelName, User user);
	
	boolean existsByLabelName(String labelName);

	@Transactional
	@Modifying
	@Query(value = "DELETE from label WHERE id = :labelId and user_id = :userId", nativeQuery = true)
	int deleteByIdAndUser(@Param("labelId") Long labelId, @Param("userId") Long userId);

	@Transactional
	void deleteAllByUser(User user);

	@Query(value = "SELECT id from label WHERE user_id = :userId", nativeQuery = true)
	List<Long> getLabelIdsByUser(@Param("userId") Long userId);

	// 批量查询每个标签关联的笔记数量（避免 N+1）
	@Query("SELECT l.id, COUNT(nl) FROM Label l LEFT JOIN l.noteList nl GROUP BY l.id")
	List<Object[]> countNotesByLabelIds();

	// 查询单个标签关联的笔记数量（修复 5.1：避免 updateLabel/mergeLabels 查全部标签）
	@Query("SELECT COUNT(nl) FROM Label l LEFT JOIN l.noteList nl WHERE l.id = :labelId GROUP BY l.id")
	Long countNotesByLabelId(@Param("labelId") Long labelId);

	// 批量查询指定标签集合的笔记数量（修复 5.2：仅查询当前页标签，替代 countNotesByLabelIds 查全部）
	@Query("SELECT l.id, COUNT(nl) FROM Label l LEFT JOIN l.noteList nl WHERE l.id IN :labelIds GROUP BY l.id")
	List<Object[]> countNotesByLabelIdsIn(@Param("labelIds") Collection<Long> labelIds);

	// 分页查询标签（支持关键词和重要性筛选）
	@EntityGraph(attributePaths = {"user"})
	Page<Label> findByLabelNameContaining(String labelName, Pageable pageable);

	@EntityGraph(attributePaths = {"user"})
	Page<Label> findByIsImportant(Boolean isImportant, Pageable pageable);

	@EntityGraph(attributePaths = {"user"})
	Page<Label> findByLabelNameContainingAndIsImportant(String labelName, Boolean isImportant, Pageable pageable);

	@EntityGraph(attributePaths = {"user"})
	Page<Label> findAll(Pageable pageable);

	// 覆盖 findAll，使用 EntityGraph 预加载 user 关联，避免 N+1
	@Override
	@EntityGraph(attributePaths = {"user"})
	List<Label> findAll();

}

