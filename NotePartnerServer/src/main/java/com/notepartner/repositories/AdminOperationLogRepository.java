package com.notepartner.repositories;

import java.time.LocalDateTime;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import com.notepartner.entities.AdminOperationLog;

@Repository
public interface AdminOperationLogRepository extends JpaRepository<AdminOperationLog, Long>, JpaSpecificationExecutor<AdminOperationLog> {

    // 步骤 5：所有列表查询抓取 admin 避免 N+1
    @EntityGraph(attributePaths = {"admin"})
    Page<AdminOperationLog> findAllByOrderByCreatedAtDesc(Pageable pageable);

    @EntityGraph(attributePaths = {"admin"})
    Page<AdminOperationLog> findByAdminIdOrderByCreatedAtDesc(Long adminId, Pageable pageable);

    @EntityGraph(attributePaths = {"admin"})
    Page<AdminOperationLog> findByOperationOrderByCreatedAtDesc(String operation, Pageable pageable);

    @EntityGraph(attributePaths = {"admin"})
    List<AdminOperationLog> findTop10ByOrderByCreatedAtDesc();

    // 按操作类型筛选
    @EntityGraph(attributePaths = {"admin"})
    Page<AdminOperationLog> findByOperationInOrderByCreatedAtDesc(List<String> operations, Pageable pageable);

    // 按日期范围查询
    @EntityGraph(attributePaths = {"admin"})
    Page<AdminOperationLog> findByCreatedAtBetweenOrderByCreatedAtDesc(
            LocalDateTime startDate, LocalDateTime endDate, Pageable pageable);

    // 按操作类型和日期范围查询
    @EntityGraph(attributePaths = {"admin"})
    Page<AdminOperationLog> findByOperationInAndCreatedAtBetweenOrderByCreatedAtDesc(
            List<String> operations, LocalDateTime startDate, LocalDateTime endDate, Pageable pageable);

    // 搜索日志内容（管理员姓名、操作类型、详情）
    @EntityGraph(attributePaths = {"admin"})
    @Query("SELECT l FROM AdminOperationLog l WHERE " +
           "LOWER(l.admin.fullName) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           "LOWER(l.operation) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           "LOWER(l.detail) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           "LOWER(l.targetType) LIKE LOWER(CONCAT('%', :keyword, '%'))")
    Page<AdminOperationLog> searchByKeyword(@Param("keyword") String keyword, Pageable pageable);

    // 搜索日志内容 + 操作类型筛选
    @EntityGraph(attributePaths = {"admin"})
    @Query("SELECT l FROM AdminOperationLog l WHERE " +
           "(LOWER(l.admin.fullName) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           "LOWER(l.operation) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           "LOWER(l.detail) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           "LOWER(l.targetType) LIKE LOWER(CONCAT('%', :keyword, '%'))) AND " +
           "l.operation IN :operations")
    Page<AdminOperationLog> searchByKeywordAndOperations(
            @Param("keyword") String keyword, 
            @Param("operations") List<String> operations, 
            Pageable pageable);

    // 搜索日志内容 + 日期范围筛选
    @EntityGraph(attributePaths = {"admin"})
    @Query("SELECT l FROM AdminOperationLog l WHERE " +
           "(LOWER(l.admin.fullName) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           "LOWER(l.operation) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           "LOWER(l.detail) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           "LOWER(l.targetType) LIKE LOWER(CONCAT('%', :keyword, '%'))) AND " +
           "l.createdAt BETWEEN :startDate AND :endDate")
    Page<AdminOperationLog> searchByKeywordAndDateRange(
            @Param("keyword") String keyword,
            @Param("startDate") LocalDateTime startDate,
            @Param("endDate") LocalDateTime endDate,
            Pageable pageable);

    // 搜索日志内容 + 操作类型 + 日期范围筛选
    @EntityGraph(attributePaths = {"admin"})
    @Query("SELECT l FROM AdminOperationLog l WHERE " +
           "(LOWER(l.admin.fullName) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           "LOWER(l.operation) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           "LOWER(l.detail) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           "LOWER(l.targetType) LIKE LOWER(CONCAT('%', :keyword, '%'))) AND " +
           "l.operation IN :operations AND " +
           "l.createdAt BETWEEN :startDate AND :endDate")
    Page<AdminOperationLog> searchByKeywordAndOperationsAndDateRange(
            @Param("keyword") String keyword,
            @Param("operations") List<String> operations,
            @Param("startDate") LocalDateTime startDate,
            @Param("endDate") LocalDateTime endDate,
            Pageable pageable);

    // 按日期范围查询（不分页，用于导出）
    @EntityGraph(attributePaths = {"admin"})
    List<AdminOperationLog> findByCreatedAtBetweenOrderByCreatedAtDesc(
            LocalDateTime startDate, LocalDateTime endDate);

    // 按操作类型和日期范围查询（不分页，用于导出）
    @EntityGraph(attributePaths = {"admin"})
    List<AdminOperationLog> findByOperationInAndCreatedAtBetweenOrderByCreatedAtDesc(
            List<String> operations, LocalDateTime startDate, LocalDateTime endDate);

    // 搜索日志内容（不分页，用于导出）
    @EntityGraph(attributePaths = {"admin"})
    @Query("SELECT l FROM AdminOperationLog l WHERE " +
           "LOWER(l.admin.fullName) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           "LOWER(l.operation) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           "LOWER(l.detail) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           "LOWER(l.targetType) LIKE LOWER(CONCAT('%', :keyword, '%'))")
    List<AdminOperationLog> searchByKeywordForExport(@Param("keyword") String keyword);

    // 搜索日志内容 + 操作类型筛选（不分页，用于导出）
    @EntityGraph(attributePaths = {"admin"})
    @Query("SELECT l FROM AdminOperationLog l WHERE " +
           "(LOWER(l.admin.fullName) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           "LOWER(l.operation) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           "LOWER(l.detail) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           "LOWER(l.targetType) LIKE LOWER(CONCAT('%', :keyword, '%'))) AND " +
           "l.operation IN :operations")
    List<AdminOperationLog> searchByKeywordAndOperationsForExport(
            @Param("keyword") String keyword, 
            @Param("operations") List<String> operations);

    // 搜索日志内容 + 日期范围筛选（不分页，用于导出）
    @EntityGraph(attributePaths = {"admin"})
    @Query("SELECT l FROM AdminOperationLog l WHERE " +
           "(LOWER(l.admin.fullName) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           "LOWER(l.operation) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           "LOWER(l.detail) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           "LOWER(l.targetType) LIKE LOWER(CONCAT('%', :keyword, '%'))) AND " +
           "l.createdAt BETWEEN :startDate AND :endDate")
    List<AdminOperationLog> searchByKeywordAndDateRangeForExport(
            @Param("keyword") String keyword,
            @Param("startDate") LocalDateTime startDate,
            @Param("endDate") LocalDateTime endDate);

    // 搜索日志内容 + 操作类型 + 日期范围筛选（不分页，用于导出）
    @EntityGraph(attributePaths = {"admin"})
    @Query("SELECT l FROM AdminOperationLog l WHERE " +
           "(LOWER(l.admin.fullName) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           "LOWER(l.operation) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           "LOWER(l.detail) LIKE LOWER(CONCAT('%', :keyword, '%')) OR " +
           "LOWER(l.targetType) LIKE LOWER(CONCAT('%', :keyword, '%'))) AND " +
           "l.operation IN :operations AND " +
           "l.createdAt BETWEEN :startDate AND :endDate")
    List<AdminOperationLog> searchByKeywordAndOperationsAndDateRangeForExport(
            @Param("keyword") String keyword,
            @Param("operations") List<String> operations,
            @Param("startDate") LocalDateTime startDate,
            @Param("endDate") LocalDateTime endDate);

    // 按操作类型统计数量（用于全局日志统计）
    @Query("SELECT l.operation, COUNT(l) FROM AdminOperationLog l GROUP BY l.operation ORDER BY COUNT(l) DESC")
    List<Object[]> countByOperation();
}
