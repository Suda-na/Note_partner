package com.notepartner.common.result;

import lombok.AllArgsConstructor;
import lombok.Getter;

/**
 * 响应状态码枚举
 */
@Getter
@AllArgsConstructor
public enum ResultCode {

    SUCCESS(200, "操作成功"),
    FAILURE(500, "操作失败"),
    VALIDATE_ERROR(400, "参数校验失败"),
    UNAUTHORIZED(401, "未认证"),
    FORBIDDEN(403, "无权限访问"),
    NOT_FOUND(404, "资源不存在"),
    METHOD_NOT_ALLOWED(405, "请求方法不允许"),
    REQUEST_TIMEOUT(408, "请求超时"),
    INTERNAL_SERVER_ERROR(500, "服务器内部错误"),
    SERVICE_UNAVAILABLE(503, "服务不可用"),

    USER_LOGIN_ERROR(1001, "用户名或密码错误"),
    USER_NOT_FOUND(1002, "用户不存在"),
    USER_ALREADY_EXISTS(1003, "用户已存在"),
    USER_DISABLED(1004, "用户已被禁用"),
    CAPTCHA_ERROR(1005, "验证码错误"),
    CAPTCHA_EXPIRED(1006, "验证码已过期"),
    TOKEN_EXPIRED(1007, "Token已过期"),
    TOKEN_INVALID(1008, "Token无效"),
    PASSWORD_ERROR(1009, "密码错误"),
    PHONE_ALREADY_BOUND(1010, "手机号已绑定"),
    EMAIL_ALREADY_BOUND(1011, "邮箱已绑定"),

    NOTE_NOT_FOUND(2001, "笔记不存在"),
    NOTE_NO_PERMISSION(2002, "无权操作该笔记"),
    NOTE_ARCHIVED(2003, "笔记已归档"),
    NOTE_DELETED(2004, "笔记已删除"),
    NOTE_LIMIT_EXCEEDED(2005, "笔记数量已达上限"),

    LABEL_NOT_FOUND(3001, "标签不存在"),
    LABEL_ALREADY_EXISTS(3002, "标签名已存在"),

    FILE_UPLOAD_ERROR(4001, "文件上传失败"),
    FILE_NOT_FOUND(4002, "文件不存在"),
    FILE_SIZE_EXCEEDED(4003, "文件大小超限"),
    FILE_TYPE_NOT_SUPPORTED(4004, "文件类型不支持"),

    AI_SERVICE_ERROR(5001, "AI服务调用失败"),
    AI_GENERATE_TIMEOUT(5002, "AI生成超时"),
    AI_QUOTA_EXCEEDED(5003, "AI配额已用完");

    private final int code;
    private final String msg;
}
