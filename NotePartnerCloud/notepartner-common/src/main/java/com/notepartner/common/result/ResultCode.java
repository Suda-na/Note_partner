package com.notepartner.common.result;

import lombok.AllArgsConstructor;
import lombok.Getter;

/**
 * 响应状态码枚举
 */
@Getter
@AllArgsConstructor
public enum ResultCode {

    /**
     * 操作成功
     */
    SUCCESS(200, "操作成功"),

    /**
     * 操作失败
     */
    FAILURE(500, "操作失败"),

    /**
     * 参数校验失败
     */
    VALIDATE_ERROR(400, "参数校验失败"),

    /**
     * 未认证
     */
    UNAUTHORIZED(401, "未认证"),

    /**
     * 无权限
     */
    FORBIDDEN(403, "无权限访问"),

    /**
     * 资源不存在
     */
    NOT_FOUND(404, "资源不存在"),

    /**
     * 方法不允许
     */
    METHOD_NOT_ALLOWED(405, "请求方法不允许"),

    /**
     * 请求超时
     */
    REQUEST_TIMEOUT(408, "请求超时"),

    /**
     * 服务器内部错误
     */
    INTERNAL_SERVER_ERROR(500, "服务器内部错误"),

    /**
     * 服务不可用
     */
    SERVICE_UNAVAILABLE(503, "服务不可用"),

    // ========== 业务错误码 1xxx ==========

    /**
     * 用户名或密码错误
     */
    USER_LOGIN_ERROR(1001, "用户名或密码错误"),

    /**
     * 用户不存在
     */
    USER_NOT_FOUND(1002, "用户不存在"),

    /**
     * 用户已存在
     */
    USER_ALREADY_EXISTS(1003, "用户已存在"),

    /**
     * 用户已禁用
     */
    USER_DISABLED(1004, "用户已被禁用"),

    /**
     * 验证码错误
     */
    CAPTCHA_ERROR(1005, "验证码错误"),

    /**
     * 验证码已过期
     */
    CAPTCHA_EXPIRED(1006, "验证码已过期"),

    /**
     * Token已过期
     */
    TOKEN_EXPIRED(1007, "Token已过期"),

    /**
     * Token无效
     */
    TOKEN_INVALID(1008, "Token无效"),

    /**
     * 密码错误
     */
    PASSWORD_ERROR(1009, "密码错误"),

    /**
     * 手机号已绑定
     */
    PHONE_ALREADY_BOUND(1010, "手机号已绑定"),

    /**
     * 邮箱已绑定
     */
    EMAIL_ALREADY_BOUND(1011, "邮箱已绑定"),

    // ========== 笔记错误码 2xxx ==========

    /**
     * 笔记不存在
     */
    NOTE_NOT_FOUND(2001, "笔记不存在"),

    /**
     * 无权操作该笔记
     */
    NOTE_NO_PERMISSION(2002, "无权操作该笔记"),

    /**
     * 笔记已归档
     */
    NOTE_ARCHIVED(2003, "笔记已归档"),

    /**
     * 笔记已删除
     */
    NOTE_DELETED(2004, "笔记已删除"),

    /**
     * 笔记数量已达上限
     */
    NOTE_LIMIT_EXCEEDED(2005, "笔记数量已达上限"),

    // ========== 标签错误码 3xxx ==========

    /**
     * 标签不存在
     */
    LABEL_NOT_FOUND(3001, "标签不存在"),

    /**
     * 标签名已存在
     */
    LABEL_ALREADY_EXISTS(3002, "标签名已存在"),

    // ========== 文件错误码 4xxx ==========

    /**
     * 文件上传失败
     */
    FILE_UPLOAD_ERROR(4001, "文件上传失败"),

    /**
     * 文件不存在
     */
    FILE_NOT_FOUND(4002, "文件不存在"),

    /**
     * 文件大小超限
     */
    FILE_SIZE_EXCEEDED(4003, "文件大小超限"),

    /**
     * 文件类型不支持
     */
    FILE_TYPE_NOT_SUPPORTED(4004, "文件类型不支持"),

    // ========== AI错误码 5xxx ==========

    /**
     * AI服务调用失败
     */
    AI_SERVICE_ERROR(5001, "AI服务调用失败"),

    /**
     * AI生成超时
     */
    AI_GENERATE_TIMEOUT(5002, "AI生成超时"),

    /**
     * AI配额已用完
     */
    AI_QUOTA_EXCEEDED(5003, "AI配额已用完");

    /**
     * 状态码
     */
    private final int code;

    /**
     * 消息
     */
    private final String msg;
}
