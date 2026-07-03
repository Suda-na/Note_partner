package com.notepartner.repositories;

import java.time.LocalDateTime;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.notepartner.entities.UserBehavior;

@Repository
public interface UserBehaviorRepository extends JpaRepository<UserBehavior, Long> {

    List<UserBehavior> findByCreatedAtBetween(LocalDateTime start, LocalDateTime end);

    @Query("SELECT CAST(b.createdAt AS DATE) as dt, COUNT(DISTINCT b.userId) as cnt FROM UserBehavior b WHERE b.createdAt >= :startDate GROUP BY CAST(b.createdAt AS DATE) ORDER BY dt")
    List<Object[]> getDailyActiveUsers(@Param("startDate") LocalDateTime startDate);

    @Query("SELECT b.action, COUNT(b) FROM UserBehavior b WHERE b.createdAt >= :startDate GROUP BY b.action ORDER BY COUNT(b) DESC")
    List<Object[]> getActionDistribution(@Param("startDate") LocalDateTime startDate);

    @Query("SELECT b.userId, u.fullName, u.email, COUNT(b) FROM UserBehavior b JOIN User u ON b.userId = u.id WHERE b.createdAt >= :startDate GROUP BY b.userId, u.fullName, u.email ORDER BY COUNT(b) DESC")
    List<Object[]> getMostActiveUsers(@Param("startDate") LocalDateTime startDate);

    @Query("SELECT COUNT(DISTINCT b.userId) FROM UserBehavior b WHERE b.createdAt >= :startDate")
    long countActiveUsersAfter(@Param("startDate") LocalDateTime startDate);

    @Query("SELECT COUNT(DISTINCT b.userId) FROM UserBehavior b WHERE b.createdAt BETWEEN :weekStart AND :weekEnd")
    long countWeeklyActiveUsers(@Param("weekStart") LocalDateTime weekStart, @Param("weekEnd") LocalDateTime weekEnd);

    @Query("SELECT COUNT(DISTINCT b.userId) FROM UserBehavior b WHERE b.createdAt >= :monthStart")
    long countMonthlyActiveUsers(@Param("monthStart") LocalDateTime monthStart);

    @Query("SELECT b.targetType, COUNT(b) FROM UserBehavior b WHERE b.createdAt >= :startDate AND b.targetType IS NOT NULL GROUP BY b.targetType ORDER BY COUNT(b) DESC")
    List<Object[]> getFeatureUsage(@Param("startDate") LocalDateTime startDate);

    // ========== 留存率查询 ==========

    /**
     * 查询指定日期活跃的用户数
     */
    @Query("SELECT COUNT(DISTINCT b.userId) FROM UserBehavior b WHERE CAST(b.createdAt AS DATE) = :date")
    long countActiveUsersOnDate(@Param("date") java.time.LocalDate date);

    /**
     * 查询在指定日期范围内都活跃的用户数（用于留存率计算）
     * 返回在 dateFrom 当天活跃且在 dateTo 当天也活跃的用户数
     */
    @Query("SELECT COUNT(DISTINCT b1.userId) FROM UserBehavior b1 WHERE CAST(b1.createdAt AS DATE) = :dateFrom AND b1.userId IN (SELECT DISTINCT b2.userId FROM UserBehavior b2 WHERE CAST(b2.createdAt AS DATE) = :dateTo)")
    long countRetainedUsers(@Param("dateFrom") java.time.LocalDate dateFrom, @Param("dateTo") java.time.LocalDate dateTo);

    /**
     * 查询指定日期注册的用户数
     */
    @Query("SELECT COUNT(u) FROM User u WHERE CAST(u.createdAt AS DATE) = :date")
    long countNewUsersOnDate(@Param("date") java.time.LocalDate date);

    /**
     * 查询在指定日期范围内活跃过的所有用户数
     */
    @Query("SELECT COUNT(DISTINCT b.userId) FROM UserBehavior b WHERE CAST(b.createdAt AS DATE) BETWEEN :dateFrom AND :dateTo")
    long countActiveUsersBetween(@Param("dateFrom") java.time.LocalDate dateFrom, @Param("dateTo") java.time.LocalDate dateTo);
}
