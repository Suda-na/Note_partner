package com.notepartner.repositories;

import java.time.LocalDateTime;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.notepartner.entities.AiUsageLog;

@Repository
public interface AiUsageLogRepository extends JpaRepository<AiUsageLog, Long> {

    List<AiUsageLog> findByCreatedAtBetween(LocalDateTime start, LocalDateTime end);

    List<AiUsageLog> findByUserId(Long userId);

    List<AiUsageLog> findByFeatureType(String featureType);

    @Query("SELECT l.featureType, COUNT(l), SUM(l.totalTokens), SUM(l.costUsd) FROM AiUsageLog l WHERE l.createdAt >= :startDate GROUP BY l.featureType")
    List<Object[]> getUsageByFeatureType(@Param("startDate") LocalDateTime startDate);

    @Query("SELECT CAST(l.createdAt AS DATE) as dt, COUNT(l) as cnt, SUM(l.totalTokens) as tokens, SUM(l.costUsd) as cost FROM AiUsageLog l WHERE l.createdAt >= :startDate GROUP BY CAST(l.createdAt AS DATE) ORDER BY dt")
    List<Object[]> getDailyUsage(@Param("startDate") LocalDateTime startDate);

    @Query("SELECT l.userId, u.fullName, u.email, COUNT(l), SUM(l.totalTokens), SUM(l.costUsd) FROM AiUsageLog l JOIN com.notepartner.entities.User u ON l.userId = u.id WHERE l.createdAt >= :startDate GROUP BY l.userId, u.fullName, u.email ORDER BY COUNT(l) DESC")
    List<Object[]> getTopUsers(@Param("startDate") LocalDateTime startDate);

    @Query("SELECT COUNT(l) FROM AiUsageLog l WHERE l.createdAt >= :startDate")
    long countAfter(@Param("startDate") LocalDateTime startDate);

    @Query("SELECT COUNT(l) FROM AiUsageLog l WHERE l.createdAt >= :startDate AND l.success = true")
    long countSuccessAfter(@Param("startDate") LocalDateTime startDate);

    @Query("SELECT COUNT(l) FROM AiUsageLog l WHERE l.createdAt >= :startDate AND l.success = false")
    long countFailAfter(@Param("startDate") LocalDateTime startDate);

    @Query("SELECT SUM(l.costUsd) FROM AiUsageLog l WHERE l.createdAt >= :startDate")
    java.math.BigDecimal getTotalCostAfter(@Param("startDate") LocalDateTime startDate);

    @Query("SELECT SUM(l.totalTokens) FROM AiUsageLog l WHERE l.createdAt >= :startDate")
    Long getTotalTokensAfter(@Param("startDate") LocalDateTime startDate);
}
