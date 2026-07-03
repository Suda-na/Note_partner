package com.notepartner.common.enums;

import org.springframework.security.core.GrantedAuthority;

/**
 * 用户角色枚举
 */
public enum UserRole implements GrantedAuthority {
    SUPER_ADMIN(1, "超级管理员"),
    ADMIN(2, "管理员"),
    USER(3, "普通用户"),
    MERCHANT(4, "商家");

    private final int value;
    private final String description;

    UserRole(int value, String description) {
        this.value = value;
        this.description = description;
    }

    public int getValue() {
        return value;
    }

    public String getDescription() {
        return description;
    }

    public static UserRole fromValue(int value) {
        for (UserRole role : UserRole.values()) {
            if (role.value == value) {
                return role;
            }
        }
        throw new IllegalArgumentException("Invalid UserRole value: " + value);
    }

    /**
     * 从字符串解析 UserRole，兼容以下输入：
     * - 数字字符串："1"、"2"、"3"、"4"
     * - 枚举名称："SUPER_ADMIN"、"ADMIN"、"USER"、"MERCHANT"
     * - 角色权限字符串："ROLE_SUPER_ADMIN"、"ROLE_ADMIN"、"ROLE_USER"、"ROLE_MERCHANT"
     */
    public static UserRole fromString(String role) {
        if (role == null || role.trim().isEmpty()) {
            throw new IllegalArgumentException("Role string cannot be null or empty");
        }
        String trimmed = role.trim();
        // 1. 尝试作为数字解析
        try {
            int value = Integer.parseInt(trimmed);
            return fromValue(value);
        } catch (NumberFormatException ignored) {
            // 不是数字，继续尝试其他格式
        }
        // 2. 去除可能的 "ROLE_" 前缀
        String name = trimmed.startsWith("ROLE_") ? trimmed.substring("ROLE_".length()) : trimmed;
        // 3. 作为枚举名称解析
        try {
            return UserRole.valueOf(name.toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("Invalid UserRole string: " + role);
        }
    }

    @Override
    public String getAuthority() {
        return "ROLE_" + this.name();
    }
}