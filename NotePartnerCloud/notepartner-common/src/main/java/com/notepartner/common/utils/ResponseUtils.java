package com.notepartner.common.utils;

import com.notepartner.common.result.R;
import com.notepartner.common.result.ResultCode;

/**
 * 响应工具类
 */
public class ResponseUtils {

    private ResponseUtils() {
    }

    /**
     * 成功响应
     *
     * @param data 数据
     * @return 成功响应
     */
    public static <T> R<T> success(T data) {
        return R.ok(data);
    }

    /**
     * 成功响应（无数据）
     *
     * @return 成功响应
     */
    public static <T> R<T> success() {
        return R.ok();
    }

    /**
     * 成功响应（自定义消息）
     *
     * @param data 数据
     * @param msg  消息
     * @return 成功响应
     */
    public static <T> R<T> success(T data, String msg) {
        return R.ok(data, msg);
    }

    /**
     * 失败响应
     *
     * @param msg 消息
     * @return 失败响应
     */
    public static <T> R<T> fail(String msg) {
        return R.fail(msg);
    }

    /**
     * 失败响应（使用状态码）
     *
     * @param code 状态码
     * @param msg  消息
     * @return 失败响应
     */
    public static <T> R<T> fail(int code, String msg) {
        return R.fail(code, msg);
    }

    /**
     * 失败响应（使用ResultCode）
     *
     * @param resultCode 结果码
     * @return 失败响应
     */
    public static <T> R<T> fail(ResultCode resultCode) {
        return R.fail(resultCode);
    }

    /**
     * 参数校验失败响应
     *
     * @param msg 消息
     * @return 参数校验失败响应
     */
    public static <T> R<T> validateError(String msg) {
        return R.fail(ResultCode.VALIDATE_ERROR.getCode(), msg);
    }

    /**
     * 未授权响应
     *
     * @return 未授权响应
     */
    public static <T> R<T> unauthorized() {
        return R.fail(ResultCode.UNAUTHORIZED);
    }

    /**
     * 未授权响应（自定义消息）
     *
     * @param msg 消息
     * @return 未授权响应
     */
    public static <T> R<T> unauthorized(String msg) {
        return R.fail(ResultCode.UNAUTHORIZED.getCode(), msg);
    }

    /**
     * 禁止访问响应
     *
     * @return 禁止访问响应
     */
    public static <T> R<T> forbidden() {
        return R.fail(ResultCode.FORBIDDEN);
    }

    /**
     * 禁止访问响应（自定义消息）
     *
     * @param msg 消息
     * @return 禁止访问响应
     */
    public static <T> R<T> forbidden(String msg) {
        return R.fail(ResultCode.FORBIDDEN.getCode(), msg);
    }

    /**
     * 资源不存在响应
     *
     * @return 资源不存在响应
     */
    public static <T> R<T> notFound() {
        return R.fail(ResultCode.NOT_FOUND);
    }

    /**
     * 资源不存在响应（自定义消息）
     *
     * @param msg 消息
     * @return 资源不存在响应
     */
    public static <T> R<T> notFound(String msg) {
        return R.fail(ResultCode.NOT_FOUND.getCode(), msg);
    }

    /**
     * 服务器内部错误响应
     *
     * @return 服务器内部错误响应
     */
    public static <T> R<T> internalError() {
        return R.fail(ResultCode.INTERNAL_SERVER_ERROR);
    }

    /**
     * 服务器内部错误响应（自定义消息）
     *
     * @param msg 消息
     * @return 服务器内部错误响应
     */
    public static <T> R<T> internalError(String msg) {
        return R.fail(ResultCode.INTERNAL_SERVER_ERROR.getCode(), msg);
    }
}