package com.notepartner.user.entity;

import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EntityListeners;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import lombok.experimental.SuperBuilder;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

/**
 * 登录历史记录实体
 * 用于准确统计用户登录次数，每次登录/Token刷新都会创建一条记录
 */
@Entity
@Table(name = "login_history")
@Getter
@Setter
@SuperBuilder
@NoArgsConstructor
@AllArgsConstructor
@EntityListeners(AuditingEntityListener.class)
public class LoginHistory extends CommonFields {

    @ManyToOne
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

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