package com.notepartner.common.exception;

import com.notepartner.common.result.ResultCode;

/**
 * 资源未找到异常
 */
public class ResourceNotFoundException extends BusinessException {

    private static final long serialVersionUID = 1L;

    public ResourceNotFoundException(String message) {
        super(ResultCode.NOT_FOUND, message);
    }

    public ResourceNotFoundException(String resource, String field, Object value) {
        super(ResultCode.NOT_FOUND, String.format("%s 不存在: %s = %s", resource, field, value));
    }
}
