package com.notepartner.common.result;

import lombok.Data;
import lombok.experimental.Accessors;

import java.io.Serializable;

/**
 * 统一响应对象 - 兼容单体应用响应格式
 * 单体应用返回：{ statusCode, message, object, expiresIn }
 * Cloud返回：{ statusCode, message, object, timestamp }
 *
 * @param <T> 数据类型
 */
@Data
@Accessors(chain = true)
public class R<T> implements Serializable {

    private static final long serialVersionUID = 1L;

    /**
     * 状态码（兼容单体应用的statusCode字段名）
     */
    private int statusCode;

    /**
     * 消息（兼容单体应用的message字段名）
     */
    private String message;

    /**
     * 数据（兼容单体应用的object字段名）
     */
    private T object;

    /**
     * 时间戳
     */
    private long timestamp = System.currentTimeMillis();

    public static <T> R<T> ok() {
        return restResult(null, ResultCode.SUCCESS.getCode(), ResultCode.SUCCESS.getMsg());
    }

    public static <T> R<T> ok(T data) {
        return restResult(data, ResultCode.SUCCESS.getCode(), ResultCode.SUCCESS.getMsg());
    }

    public static <T> R<T> ok(T data, String msg) {
        return restResult(data, ResultCode.SUCCESS.getCode(), msg);
    }

    public static <T> R<T> fail() {
        return restResult(null, ResultCode.FAILURE.getCode(), ResultCode.FAILURE.getMsg());
    }

    public static <T> R<T> fail(String msg) {
        return restResult(null, ResultCode.FAILURE.getCode(), msg);
    }

    public static <T> R<T> fail(int code, String msg) {
        return restResult(null, code, msg);
    }

    public static <T> R<T> fail(ResultCode resultCode) {
        return restResult(null, resultCode.getCode(), resultCode.getMsg());
    }

    public boolean isSuccess() {
        return ResultCode.SUCCESS.getCode() == this.statusCode;
    }

    private static <T> R<T> restResult(T data, int code, String msg) {
        R<T> r = new R<>();
        r.setStatusCode(code);
        r.setObject(data);
        r.setMessage(msg);
        return r;
    }
}
