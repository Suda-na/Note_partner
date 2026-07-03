package com.notepartner.common.result;

import lombok.Data;
import lombok.experimental.Accessors;

import java.io.Serializable;

/**
 * 统一响应对象 - 兼容 NotePartnerAdmin 前端响应拦截器
 * 返回格式：{ statusCode, message, object, timestamp }
 *
 * @param <T> 数据类型
 */
@Data
@Accessors(chain = true)
public class R<T> implements Serializable {

    private static final long serialVersionUID = 1L;

    private int statusCode;
    private String message;
    private T object;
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
