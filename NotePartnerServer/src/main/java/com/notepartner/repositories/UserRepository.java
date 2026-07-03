package com.notepartner.repositories;

import org.springframework.cache.annotation.Cacheable;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.notepartner.entities.User;
import com.notepartner.utility.Utils;

import java.util.List;
import java.util.Optional;

@Repository
public interface UserRepository extends JpaRepository<User, Long>, JpaSpecificationExecutor<User> {

	// findByEmail 不加缓存：User 的 password 字段有 @JsonIgnore，
	// 缓存到 Redis 后反序列化会丢失 password，导致 Spring Security 认证失败
	Optional<User> findByEmail(String email);

	List<User> findAllByEmailIn(Iterable<String> emails);

	@Query("SELECT u.id, u.createdAt, u.email, u.fullName, u.profilePicture, u.status, u.updatedAt, u.role FROM User u WHERE u.email = :email")
	List<Object[]> findSpecificFieldsByEmail(@Param("email") String email);

	long countByStatus(Utils.Status status);

	long countByRole(Integer role);

	Page<User> findByFullNameContainingOrEmailContaining(String fullName, String email, Pageable pageable);

	Page<User> findByStatus(Utils.Status status, Pageable pageable);

	Page<User> findByRole(Integer role, Pageable pageable);

	List<User> findTop5ByDeletedFalseOrderByCreatedAtDesc();

	long countByCreatedAtAfter(java.time.LocalDateTime createdAt);

	@Query(value = "SELECT CAST(u.created_at AS DATE) as dt, COUNT(*) as cnt FROM users u WHERE u.created_at >= :startDate GROUP BY CAST(u.created_at AS DATE) ORDER BY dt", nativeQuery = true)
	List<Object[]> countByDateAfter(@Param("startDate") java.time.LocalDateTime startDate);

	List<User> findByRole(Integer role);

	// ========== 新增：count 查询替代集合加载（步骤 5）==========

	@Query("SELECT COUNT(n) FROM Note n WHERE n.createdBy.id = :userId")
	long countNotesByUserId(@Param("userId") Long userId);

	@Query("SELECT COUNT(l) FROM Label l WHERE l.user.id = :userId")
	long countLabelsByUserId(@Param("userId") Long userId);

	// ========== 批量 count 查询，避免 N+1 ==========

	@Query("SELECT n.createdBy.id, COUNT(n) FROM Note n WHERE n.createdBy.id IN :userIds GROUP BY n.createdBy.id")
	List<Object[]> countNotesByUserIds(@Param("userIds") List<Long> userIds);

	@Query("SELECT l.user.id, COUNT(l) FROM Label l WHERE l.user.id IN :userIds GROUP BY l.user.id")
	List<Object[]> countLabelsByUserIds(@Param("userIds") List<Long> userIds);

	// 用户统计：active 状态计数
	@Query("SELECT COUNT(u) FROM User u WHERE u.status = :status")
	long countActiveUsers(@Param("status") Utils.Status status);

	// 按状态查询用户列表（用于协作者选择等场景）
	List<User> findByStatus(Utils.Status status);

}
