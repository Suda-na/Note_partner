package com.notepartner.user.repository;

import java.time.LocalDateTime;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import com.notepartner.user.entity.LoginHistory;

@Repository
public interface LoginHistoryRepository extends JpaRepository<LoginHistory, Long> {

    /**
     * 统计指定时间之后的登录次数（包括首次登录和Token刷新）
     */
    long countByCreatedAtAfter(LocalDateTime dateTime);

    /**
     * 统计指定时间之后的独立登录用户数（去重）
     */
    @Query("SELECT COUNT(DISTINCT lh.user.id) FROM LoginHistory lh WHERE lh.createdAt > :dateTime")
    long countDistinctUsersAfter(@Param("dateTime") LocalDateTime dateTime);
}