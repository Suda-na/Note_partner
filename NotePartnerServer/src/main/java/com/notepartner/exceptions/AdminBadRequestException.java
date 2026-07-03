package com.notepartner.exceptions;

/**
 * 管理端参数校验异常（HTTP 400）
 * 用于业务校验失败：状态非法、只能审批待审核用户等
 */
public class AdminBadRequestException extends RuntimeException {
    public AdminBadRequestException(String message) {
        super(message);
    }
}
