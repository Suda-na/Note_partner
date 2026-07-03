package com.notepartner.auth.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.SuperBuilder;

/**
 * 登录历史记录实体
 * 用于准确统计用户登录次数，每次登录/Token刷新都会创建一条记录
 */
@Entity
@Table(name = "login_history")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@SuperBuilder
public class LoginHistory extends CommonFields {

    @Column(name = "user_id", nullable = false)
    private Long userId;

    /** 登录类型：LOGIN=首次登录，REFRESH=Token刷新 */
    @Column(nullable = false, length = 20)
    private String loginType;

    /** 客户端IP地址 */
    @Column(name = "ip_address", length = 50)
    private String ipAddress;

    /** User-Agent */
    @Column(name = "user_agent", length = 500)
    private String userAgent;
}
