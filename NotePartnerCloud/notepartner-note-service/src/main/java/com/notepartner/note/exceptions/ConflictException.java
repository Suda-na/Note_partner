package com.notepartner.note.exceptions;

/**
 * 资源冲突异常（HTTP 409）
 * 用于标签名称重复、邮箱已被使用等状态冲突场景
 */
public class ConflictException extends RuntimeException {
    public ConflictException(String message) {
        super(message);
    }
}

