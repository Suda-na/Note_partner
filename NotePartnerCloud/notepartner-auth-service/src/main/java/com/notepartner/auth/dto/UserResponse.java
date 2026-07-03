package com.notepartner.auth.dto;

import lombok.Builder;
import lombok.Data;

import java.io.Serializable;
import java.time.LocalDateTime;

/**
 * 用户响应DTO - 兼容单体应用格式
 * 单体应用返回：{ id, fullName, email, status, role(Integer), createdAt, updatedAt, profilePicture }
 */
@Data
@Builder
public class UserResponse implements Serializable {

    private static final long serialVersionUID = 1L;

    /**
     * 用户ID
     */
    private Long id;

    /**
     * 用户全名（兼容单体应用的fullName字段）
     */
    private String fullName;

    /**
     * 邮箱
     */
    private String email;

    /**
     * 状态（ACTIVE/INACTIVE）
     */
    private String status;

    /**
     * 角色（Integer类型，兼容单体应用）
     */
    private Integer role;

    /**
     * 创建时间
     */
    private LocalDateTime createdAt;

    /**
     * 更新时间
     */
    private LocalDateTime updatedAt;

    /**
     * 头像URL（兼容单体应用的profilePicture字段）
     */
    private String profilePicture;
}
