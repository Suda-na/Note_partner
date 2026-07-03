package com.notepartner.admin.repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import com.notepartner.admin.entity.AdminOperationLog;

import java.time.LocalDateTime;
import java.util.List;

@Repository
public interface AdminOperationLogRepository extends JpaRepository<AdminOperationLog, Long> {
    Page<AdminOperationLog> findByAdminIdOrderByCreatedAtDesc(Long adminId, Pageable pageable);
    Page<AdminOperationLog> findAllByOrderByCreatedAtDesc(Pageable pageable);

    @Query("SELECT l.operation, COUNT(l) FROM AdminOperationLog l GROUP BY l.operation")
    List<Object[]> countByOperation();

    // 按多条件筛选查询（不分页，用于导出）
    @Query("SELECT l FROM AdminOperationLog l WHERE " +
           "(:operation IS NULL OR :operation = '' OR l.operation = :operation) AND " +
           "(:targetType IS NULL OR :targetType = '' OR l.targetType = :targetType) AND " +
           "(:adminName IS NULL OR :adminName = '' OR l.adminName LIKE %:adminName%) AND " +
           "(:ipAddress IS NULL OR :ipAddress = '' OR l.ipAddress LIKE %:ipAddress%) AND " +
           "(:startDate IS NULL OR l.createdAt >= :startDate) AND " +
           "(:endDate IS NULL OR l.createdAt <= :endDate) AND " +
           "(:keyword IS NULL OR :keyword = '' OR " +
           "    l.adminName LIKE %:keyword% OR " +
           "    l.adminEmail LIKE %:keyword% OR " +
           "    l.operation LIKE %:keyword% OR " +
           "    l.targetType LIKE %:keyword% OR " +
           "    l.ipAddress LIKE %:keyword% OR " +
           "    l.detail LIKE %:keyword%) " +
           "ORDER BY l.createdAt DESC")
    List<AdminOperationLog> findByFilters(
            @Param("operation") String operation,
            @Param("targetType") String targetType,
            @Param("adminName") String adminName,
            @Param("ipAddress") String ipAddress,
            @Param("startDate") LocalDateTime startDate,
            @Param("endDate") LocalDateTime endDate,
            @Param("keyword") String keyword);

    // 按多条件筛选查询（分页）
    @Query("SELECT l FROM AdminOperationLog l WHERE " +
           "(:operation IS NULL OR :operation = '' OR l.operation = :operation) AND " +
           "(:targetType IS NULL OR :targetType = '' OR l.targetType = :targetType) AND " +
           "(:adminName IS NULL OR :adminName = '' OR l.adminName LIKE %:adminName%) AND " +
           "(:ipAddress IS NULL OR :ipAddress = '' OR l.ipAddress LIKE %:ipAddress%) AND " +
           "(:startDate IS NULL OR l.createdAt >= :startDate) AND " +
           "(:endDate IS NULL OR l.createdAt <= :endDate) AND " +
           "(:keyword IS NULL OR :keyword = '' OR " +
           "    l.adminName LIKE %:keyword% OR " +
           "    l.adminEmail LIKE %:keyword% OR " +
           "    l.operation LIKE %:keyword% OR " +
           "    l.targetType LIKE %:keyword% OR " +
           "    l.ipAddress LIKE %:keyword% OR " +
           "    l.detail LIKE %:keyword%)")
    Page<AdminOperationLog> findByFiltersPaged(
            @Param("operation") String operation,
            @Param("targetType") String targetType,
            @Param("adminName") String adminName,
            @Param("ipAddress") String ipAddress,
            @Param("startDate") LocalDateTime startDate,
            @Param("endDate") LocalDateTime endDate,
            @Param("keyword") String keyword,
            Pageable pageable);

    // 按多条件筛选计数
    @Query("SELECT COUNT(l) FROM AdminOperationLog l WHERE " +
           "(:operation IS NULL OR :operation = '' OR l.operation = :operation) AND " +
           "(:targetType IS NULL OR :targetType = '' OR l.targetType = :targetType) AND " +
           "(:adminName IS NULL OR :adminName = '' OR l.adminName LIKE %:adminName%) AND " +
           "(:ipAddress IS NULL OR :ipAddress = '' OR l.ipAddress LIKE %:ipAddress%) AND " +
           "(:startDate IS NULL OR l.createdAt >= :startDate) AND " +
           "(:endDate IS NULL OR l.createdAt <= :endDate) AND " +
           "(:keyword IS NULL OR :keyword = '' OR " +
           "    l.adminName LIKE %:keyword% OR " +
           "    l.adminEmail LIKE %:keyword% OR " +
           "    l.operation LIKE %:keyword% OR " +
           "    l.targetType LIKE %:keyword% OR " +
           "    l.ipAddress LIKE %:keyword% OR " +
           "    l.detail LIKE %:keyword%)")
    long countByFilters(
            @Param("operation") String operation,
            @Param("targetType") String targetType,
            @Param("adminName") String adminName,
            @Param("ipAddress") String ipAddress,
            @Param("startDate") LocalDateTime startDate,
            @Param("endDate") LocalDateTime endDate,
            @Param("keyword") String keyword);
}
