package com.notepartner.repositories;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

import com.notepartner.entities.AdminOperationLog;
import com.notepartner.entities.User;

import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;

/**
 * 管理员操作日志动态查询 Specification
 * 支持 keyword / operation / startDate / endDate / adminName / ipAddress / targetType 组合筛选
 */
public class AdminOperationLogSpecification {

    private AdminOperationLogSpecification() {}

    public static Specification<AdminOperationLog> build(
            String keyword, String operation,
            LocalDateTime startDate, LocalDateTime endDate,
            String adminName, String ipAddress, String targetType) {

        return (root, query, cb) -> {
            // count 查询不需要 fetch
            boolean isCountQuery = query.getResultType() == Long.class || query.getResultType() == long.class;

            List<Predicate> predicates = new ArrayList<>();

            // 操作类型筛选（支持逗号分隔多选）
            List<String> operationList = parseOperationList(operation);
            if (!operationList.isEmpty()) {
                predicates.add(root.get("operation").in(operationList));
            }

            // 日期范围筛选
            if (startDate != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("createdAt"), startDate));
            }
            if (endDate != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("createdAt"), endDate));
            }

            // 管理员名称筛选（模糊匹配 admin.fullName）
            if (adminName != null && !adminName.trim().isEmpty()) {
                Join<AdminOperationLog, User> adminJoin = root.join("admin", JoinType.INNER);
                String likePattern = "%" + adminName.trim().toLowerCase() + "%";
                predicates.add(cb.like(cb.lower(adminJoin.get("fullName")), likePattern));
            }

            // IP 地址筛选（模糊匹配）
            if (ipAddress != null && !ipAddress.trim().isEmpty()) {
                String likePattern = "%" + ipAddress.trim().toLowerCase() + "%";
                predicates.add(cb.like(cb.lower(root.get("ipAddress")), likePattern));
            }

            // 目标类型筛选（精确匹配）
            if (targetType != null && !targetType.trim().isEmpty()) {
                predicates.add(cb.equal(root.get("targetType"), targetType.trim()));
            }

            // 关键词模糊搜索（管理员姓名、操作类型、详情、目标类型）
            if (keyword != null && !keyword.trim().isEmpty()) {
                String likePattern = "%" + keyword.trim().toLowerCase() + "%";
                Join<AdminOperationLog, User> adminJoin = root.join("admin", JoinType.LEFT);
                predicates.add(cb.or(
                        cb.like(cb.lower(adminJoin.get("fullName")), likePattern),
                        cb.like(cb.lower(root.get("operation")), likePattern),
                        cb.like(cb.lower(root.get("detail")), likePattern),
                        cb.like(cb.lower(root.get("targetType")), likePattern)
                ));
            }

            // 非计数查询时预加载 admin 避免 N+1
            if (!isCountQuery) {
                root.fetch("admin", JoinType.LEFT);
                query.distinct(true);
            }

            // 默认按 createdAt 降序
            if (!isCountQuery) {
                query.orderBy(cb.desc(root.get("createdAt")));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }

    /**
     * 解析操作类型列表（支持逗号分隔）
     */
    private static List<String> parseOperationList(String operation) {
        if (operation == null || operation.trim().isEmpty()) {
            return List.of();
        }
        return Arrays.stream(operation.split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .toList();
    }
}
