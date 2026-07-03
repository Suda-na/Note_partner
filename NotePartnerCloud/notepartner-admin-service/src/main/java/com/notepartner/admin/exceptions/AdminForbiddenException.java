package com.notepartner.admin.exceptions;

import com.notepartner.common.exception.BusinessException;
import com.notepartner.common.result.ResultCode;

/**
 * 管理后台权限不足异常（403 Forbidden）
 */
public class AdminForbiddenException extends BusinessException {

    private static final long serialVersionUID = 1L;

    public AdminForbiddenException(String message) {
        super(ResultCode.FORBIDDEN, message);
    }

    public AdminForbiddenException(String message, Throwable cause) {
        super(ResultCode.FORBIDDEN, message);
        initCause(cause);
    }
}