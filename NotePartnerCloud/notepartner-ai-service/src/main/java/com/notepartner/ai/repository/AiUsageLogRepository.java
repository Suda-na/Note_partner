package com.notepartner.ai.repository;

import com.notepartner.ai.entity.AiUsageLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Repository
public interface AiUsageLogRepository extends JpaRepository<AiUsageLog, Long> {
    List<AiUsageLog> findByUserId(Long userId);
    List<AiUsageLog> findByUserIdAndFeatureType(Long userId, String featureType);
    List<AiUsageLog> findBySuccess(Boolean success);

    // 按用户ID和日期范围统计成功调用次数（用于每日限额检查）
    @Query("SELECT COUNT(a) FROM AiUsageLog a WHERE a.userId = :userId AND a.success = true AND a.createdAt >= :startDate")
    long countSuccessByUserIdAfter(@Param("userId") Long userId, @Param("startDate") LocalDateTime startDate);

    // 统计方法（供admin-service调用）
    @Query("SELECT COUNT(a) FROM AiUsageLog a WHERE a.createdAt >= :startDate")
    long countAfter(@Param("startDate") LocalDateTime startDate);

    @Query("SELECT COUNT(a) FROM AiUsageLog a WHERE a.createdAt >= :startDate AND a.success = true")
    long countSuccessAfter(@Param("startDate") LocalDateTime startDate);

    @Query("SELECT COUNT(a) FROM AiUsageLog a WHERE a.createdAt >= :startDate AND a.success = false")
    long countFailAfter(@Param("startDate") LocalDateTime startDate);

    @Query("SELECT COALESCE(SUM(a.costUsd), 0) FROM AiUsageLog a WHERE a.createdAt >= :startDate")
    BigDecimal getTotalCostAfter(@Param("startDate") LocalDateTime startDate);

    @Query("SELECT COALESCE(SUM(a.totalTokens), 0) FROM AiUsageLog a WHERE a.createdAt >= :startDate")
    Long getTotalTokensAfter(@Param("startDate") LocalDateTime startDate);

    @Query("SELECT a.featureType, COUNT(a), COALESCE(SUM(a.totalTokens), 0), COALESCE(SUM(a.costUsd), 0) " +
           "FROM AiUsageLog a WHERE a.createdAt >= :startDate GROUP BY a.featureType ORDER BY COUNT(a) DESC")
    List<Object[]> getUsageByFeatureType(@Param("startDate") LocalDateTime startDate);

    @Query("SELECT CAST(a.createdAt AS DATE), COUNT(a), COALESCE(SUM(a.totalTokens), 0), COALESCE(SUM(a.costUsd), 0) " +
           "FROM AiUsageLog a WHERE a.createdAt >= :startDate GROUP BY CAST(a.createdAt AS DATE) ORDER BY CAST(a.createdAt AS DATE)")
    List<Object[]> getDailyUsage(@Param("startDate") LocalDateTime startDate);

    @Query("SELECT a.userId, COUNT(a), COALESCE(SUM(a.totalTokens), 0), COALESCE(SUM(a.costUsd), 0) " +
           "FROM AiUsageLog a WHERE a.createdAt >= :startDate AND a.userId IS NOT NULL " +
           "GROUP BY a.userId ORDER BY COUNT(a) DESC")
    List<Object[]> getTopUsers(@Param("startDate") LocalDateTime startDate);
}