package com.notepartner.repositories;

import java.time.LocalDateTime;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import com.notepartner.entities.RefreshToken;
import com.notepartner.entities.User;

import org.springframework.transaction.annotation.Transactional;

@Repository
public interface RefreshTokenRepository extends JpaRepository<RefreshToken, Long> {

	Optional<RefreshToken> findByToken(String token);

	Optional<RefreshToken> findByUser(User user);

	@Transactional
	@Modifying
	@Query("DELETE FROM RefreshToken r WHERE r.user = :user")
	int deleteByUser(@Param("user") User user);

	// 统计指定时间之后创建的token数量（用于统计首次登录用户数）
	long countByCreatedAtAfter(LocalDateTime dateTime);

	// 统计指定时间之后更新的token数量（用于统计今日登录次数）
	// 因为每次登录都会更新token，所以updatedAt能反映最近登录时间
	long countByUpdatedAtAfter(LocalDateTime dateTime);

}
