package com.notepartner.label.repository;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import com.notepartner.label.entity.Label;

@Repository
public interface LabelRepository extends JpaRepository<Label, Long> {

	Optional<Label> findByIdAndUserId(Long id, Long userId);

	List<Label> findAllByUserIdOrderByLabelName(Long userId);

	long countByUserId(Long userId);

	boolean existsByLabelNameAndUserId(String labelName, Long userId);

	boolean existsByLabelName(String labelName);

	@Transactional
	@Modifying
	@Query(value = "DELETE FROM label WHERE id = :labelId AND user_id = :userId", nativeQuery = true)
	int deleteByIdAndUserId(@Param("labelId") Long labelId, @Param("userId") Long userId);

	@Transactional
	void deleteAllByUserId(Long userId);

	@Query(value = "SELECT id FROM label WHERE user_id = :userId", nativeQuery = true)
	List<Long> getLabelIdsByUserId(@Param("userId") Long userId);

	// 分页查询标签（支持关键词和重要性筛选）
	Page<Label> findByLabelNameContaining(String labelName, Pageable pageable);

	Page<Label> findByIsImportant(Boolean isImportant, Pageable pageable);

	Page<Label> findByLabelNameContainingAndIsImportant(String labelName, Boolean isImportant, Pageable pageable);

	// 查询指定用户的所有标签ID
	@Query("SELECT l.id FROM Label l WHERE l.userId = :userId")
	List<Long> findLabelIdsByUserId(@Param("userId") Long userId);

	// 查询指定用户指定标签ID列表
	@Query("SELECT l FROM Label l WHERE l.userId = :userId AND l.id IN :labelIds")
	List<Label> findByUserIdAndIdIn(@Param("userId") Long userId, @Param("labelIds") Collection<Long> labelIds);

}