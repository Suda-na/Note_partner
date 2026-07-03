package com.notepartner.common.enums;

/**
 * 用户状态枚举
 */
public enum UserStatus {
    ACTIVE, INACTIVE, PENDING, REJECTED;

    public static UserStatus findByName(String name) {
        for (UserStatus status : values()) {
            if (status.name().equalsIgnoreCase(name)) {
                return status;
            }
        }
        return null;
    }

    /**
     * 检查用户是否可以登录
     */
    public boolean canLogin() {
        return this == ACTIVE;
    }

    /**
     * 检查用户是否需要审批
     */
    public boolean isPending() {
        return this == PENDING;
    }

    /**
     * 检查用户是否被拒绝
     */
    public boolean isRejected() {
        return this == REJECTED;
    }
}