package com.notepartner.user.repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.notepartner.user.entity.User;
import com.notepartner.common.enums.UserStatus;

import java.util.List;
import java.util.Optional;

@Repository
public interface UserRepository extends JpaRepository<User, Long>, JpaSpecificationExecutor<User> {

	Optional<User> findByEmail(String email);

	List<User> findAllByEmailIn(Iterable<String> emails);

	@Query("SELECT u.id, u.createdAt, u.email, u.fullName, u.profilePicture, u.status, u.updatedAt, u.role FROM User u WHERE u.email = :email")
	List<Object[]> findSpecificFieldsByEmail(@Param("email") String email);

	long countByStatus(UserStatus status);

	long countByRole(Integer role);

	Page<User> findByFullNameContainingOrEmailContaining(String fullName, String email, Pageable pageable);

	Page<User> findByStatus(UserStatus status, Pageable pageable);

	Page<User> findByRole(Integer role, Pageable pageable);

	List<User> findTop5ByOrderByCreatedAtDesc();

	long countByCreatedAtAfter(java.time.LocalDateTime createdAt);

	@Query(value = "SELECT CAST(u.created_at AS DATE) as dt, COUNT(*) as cnt FROM users u WHERE u.created_at >= :startDate GROUP BY CAST(u.created_at AS DATE) ORDER BY dt", nativeQuery = true)
	List<Object[]> countByDateAfter(@Param("startDate") java.time.LocalDateTime startDate);

	List<User> findByRole(Integer role);

	// 用户统计：active 状态计数
	@Query("SELECT COUNT(u) FROM User u WHERE u.status = :status")
	long countActiveUsers(@Param("status") UserStatus status);

	// 按状态查询用户列表（用于协作者选择等场景）
	List<User> findByStatus(UserStatus status);

}