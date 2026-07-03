package com.notepartner.admin.exceptions;

import com.notepartner.common.exception.BusinessException;
import com.notepartner.common.result.ResultCode;

/**
 * 管理后台请求异常（400 Bad Request）
 */
public class AdminBadRequestException extends BusinessException {

    private static final long serialVersionUID = 1L;

    public AdminBadRequestException(String message) {
        super(ResultCode.VALIDATE_ERROR, message);
    }

    public AdminBadRequestException(String message, Throwable cause) {
        super(ResultCode.VALIDATE_ERROR, message);
        initCause(cause);
    }
}