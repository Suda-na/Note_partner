package com.notepartner.repositories;

import com.notepartner.entities.User;
import com.notepartner.utility.Utils;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.jpa.domain.Specification;

import java.util.ArrayList;
import java.util.List;

/**
 * 用户动态查询 Specification，支持 keyword/status/role 组合筛选
 */
public class UserSpecification {

    private UserSpecification() {}

    public static Specification<User> build(String keyword, String status, String role) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            if (keyword != null && !keyword.trim().isEmpty()) {
                String likePattern = "%" + keyword.trim().toLowerCase() + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("fullName")), likePattern),
                        cb.like(cb.lower(root.get("email")), likePattern)
                ));
            }

            if (status != null && !status.isEmpty()) {
                predicates.add(cb.equal(root.get("status"), Utils.Status.valueOf(status.toUpperCase())));
            }

            if (role != null && !role.isEmpty()) {
                try {
                    int roleValue = Integer.parseInt(role);
                    predicates.add(cb.equal(root.get("role"), roleValue));
                } catch (NumberFormatException e) {
                    // 支持枚举名输入，如 "ADMIN" -> 2
                    try {
                        com.notepartner.enums.UserRole userRole = com.notepartner.enums.UserRole.fromString(role);
                        predicates.add(cb.equal(root.get("role"), userRole.getValue()));
                    } catch (IllegalArgumentException ignored) {
                        // 忽略无效角色，返回全部
                    }
                }
            }

            return cb.and(predicates.toArray(new jakarta.persistence.criteria.Predicate[0]));
        };
    }
}
