package com.notepartner.common.utils;

import com.notepartner.common.dto.PageRequest;
import com.notepartner.common.dto.PageResponse;

import java.util.List;

/**
 * 分页工具类
 */
public class PageUtils {

    private PageUtils() {
    }

    /**
     * 创建分页响应
     */
    public static <T> PageResponse<T> createPageResponse(List<T> list, long total, int page, int size) {
        return new PageResponse<>(list, total, page, size);
    }

    /**
     * 从PageRequest获取页码（从0开始）
     */
    public static int getPage(PageRequest request) {
        return request.getPage();
    }

    /**
     * 从PageRequest获取每页大小
     */
    public static int getSize(PageRequest request) {
        return request.getSize();
    }
}
