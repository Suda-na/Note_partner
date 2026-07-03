package com.notepartner.auth.repository;

import com.notepartner.auth.entity.LoginHistory;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;

@Repository
public interface LoginHistoryRepository extends JpaRepository<LoginHistory, Long> {

    long countByCreatedAtAfter(LocalDateTime dateTime);

    @Query("SELECT COUNT(DISTINCT lh.userId) FROM LoginHistory lh WHERE lh.createdAt >= :startOfDay")
    long countDistinctUsersAfter(LocalDateTime startOfDay);
}
