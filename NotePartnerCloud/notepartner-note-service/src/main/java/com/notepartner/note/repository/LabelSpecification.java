package com.notepartner.note.repository;

import com.notepartner.note.entity.Label;
import com.notepartner.note.entity.SpecificNote;
import com.notepartner.note.entity.User;
import jakarta.persistence.criteria.*;
import org.springframework.data.jpa.domain.Specification;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/**
 * 标签动态查询 Specification，支持 keyword/isImportant/userId/日期范围 组合筛选
 * 支持 userName/noteCount 等关联字段排序
 */
public class LabelSpecification {

    private LabelSpecification() {}

    public static Specification<Label> build(String keyword, Boolean isImportant, Long userId,
                                              LocalDateTime startDate, LocalDateTime endDate,
                                              String sortBy, String sortOrder) {
        return (root, query, cb) -> {
            // count 查询不需要 fetch 和 orderBy
            boolean isCountQuery = query.getResultType() == Long.class || query.getResultType() == long.class;

            List<Predicate> predicates = new ArrayList<>();

            // 关键词模糊匹配标签名
            if (keyword != null && !keyword.trim().isEmpty()) {
                String likePattern = "%" + keyword.trim().toLowerCase() + "%";
                predicates.add(cb.like(cb.lower(root.get("labelName")), likePattern));
            }

            // 重要性筛选
            if (isImportant != null) {
                predicates.add(cb.equal(root.get("isImportant"), isImportant));
            }

            // 用户ID筛选
            if (userId != null) {
                predicates.add(cb.equal(root.get("user").get("id"), userId));
            }

            // 创建时间范围筛选
            if (startDate != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("createdAt"), startDate));
            }
            if (endDate != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("createdAt"), endDate));
            }

            // 非计数查询：添加 fetch 预加载 user，避免 N+1
            if (!isCountQuery) {
                root.fetch("user", JoinType.LEFT);
            }

            // 关联字段排序
            if (!isCountQuery && sortBy != null) {
                Join<Label, User> userJoin = root.join("user", JoinType.LEFT);

                switch (sortBy) {
                    case "userName" -> {
                        Expression<String> sortExpr = cb.lower(userJoin.get("fullName"));
                        query.orderBy("asc".equalsIgnoreCase(sortOrder)
                                ? cb.asc(sortExpr) : cb.desc(sortExpr));
                    }
                    case "noteCount" -> {
                        // 子查询计算每个标签关联的笔记数量
                        Subquery<Long> noteCountSub = query.subquery(Long.class);
                        Root<SpecificNote> snRoot = noteCountSub.from(SpecificNote.class);
                        Join<SpecificNote, Label> snLabelJoin = snRoot.join("labelSet", JoinType.INNER);
                        noteCountSub.select(cb.count(snRoot.get("id")));
                        noteCountSub.where(cb.equal(snLabelJoin.get("id"), root.get("id")));
                        query.orderBy("asc".equalsIgnoreCase(sortOrder)
                                ? cb.asc(noteCountSub) : cb.desc(noteCountSub));
                    }
                    default -> {
                        // Label 实体自身字段排序
                        String entityField = mapSortField(sortBy);
                        Expression<?> sortExpr = root.get(entityField);
                        query.orderBy("asc".equalsIgnoreCase(sortOrder)
                                ? cb.asc(sortExpr) : cb.desc(sortExpr));
                    }
                }

                // 使用 fetch 时需要 distinct 防止重复行
                query.distinct(true);
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }

    /**
     * 将前端排序字段映射到 Label 实体字段名
     */
    private static String mapSortField(String sortBy) {
        return switch (sortBy) {
            case "name" -> "labelName";
            case "labelName", "isImportant", "createdAt", "updatedAt", "id" -> sortBy;
            default -> "createdAt";
        };
    }
}

