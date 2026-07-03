package com.notepartner.common.constant;

/**
 * 公共常量
 */
public class CommonConstant {

    private CommonConstant() {
    }

    /**
     * UTF-8字符集
     */
    public static final String UTF8 = "UTF-8";

    /**
     * 成功标记
     */
    public static final String SUCCESS = "success";

    /**
     * 失败标记
     */
    public static final String FAIL = "fail";

    /**
     * 用户Token前缀
     */
    public static final String TOKEN_PREFIX = "Bearer ";

    /**
     * Token请求头
     */
    public static final String TOKEN_HEADER = "Authorization";

    /**
     * 用户ID请求头
     */
    public static final String USER_ID_HEADER = "X-User-Id";

    /**
     * 用户角色请求头
     */
    public static final String USER_ROLE_HEADER = "X-User-Role";

    /**
     * 超级管理员角色
     */
    public static final String ROLE_ADMIN = "admin";

    /**
     * 普通用户角色
     */
    public static final String ROLE_USER = "user";

    /**
     * 商家角色
     */
    public static final String ROLE_MERCHANT = "merchant";

    /**
     * Redis Key前缀
     */
    public static final String REDIS_PREFIX = "notepartner:";

    /**
     * 用户Token Redis Key前缀
     */
    public static final String USER_TOKEN_PREFIX = REDIS_PREFIX + "user:token:";

    /**
     * 验证码Redis Key前缀
     */
    public static final String CAPTCHA_PREFIX = REDIS_PREFIX + "captcha:";

    /**
     * 用户信息Redis Key前缀
     */
    public static final String USER_INFO_PREFIX = REDIS_PREFIX + "user:info:";

    /**
     * 默认页码
     */
    public static final int DEFAULT_PAGE = 1;

    /**
     * 默认每页数量
     */
    public static final int DEFAULT_PAGE_SIZE = 10;

    /**
     * 最大每页数量
     */
    public static final int MAX_PAGE_SIZE = 100;
}
