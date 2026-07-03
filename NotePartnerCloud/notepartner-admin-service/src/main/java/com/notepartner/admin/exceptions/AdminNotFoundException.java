package com.notepartner.admin.exceptions;

import com.notepartner.common.exception.BusinessException;
import com.notepartner.common.result.ResultCode;

/**
 * 管理后台资源未找到异常（404 Not Found）
 */
public class AdminNotFoundException extends BusinessException {

    private static final long serialVersionUID = 1L;

    public AdminNotFoundException(String message) {
        super(ResultCode.NOT_FOUND, message);
    }

    public AdminNotFoundException(String resource, String field, Object value) {
        super(ResultCode.NOT_FOUND, String.format("%s 不存在: %s = %s", resource, field, value));
    }
}