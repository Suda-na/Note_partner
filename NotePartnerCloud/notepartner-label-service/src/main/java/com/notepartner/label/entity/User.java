package com.notepartner.label.entity;

import lombok.Data;
import lombok.NoArgsConstructor;
import lombok.AllArgsConstructor;
import lombok.Builder;

/**
 * 用户实体（仅用于label-service内部，不与其他服务共享）
 * 在微服务架构中，用户数据应通过Feign客户端从user-service获取
 * 此类仅用于临时兼容，后续应重构为使用DTO
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class User {
    private Long id;
    private String fullName;
    private String email;
    private String profilePicture;
}