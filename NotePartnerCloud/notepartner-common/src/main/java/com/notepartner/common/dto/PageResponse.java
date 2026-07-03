package com.notepartner.common.dto;

import lombok.Data;

import java.io.Serializable;
import java.util.Collections;
import java.util.List;

/**
 * 分页响应对象
 *
 * @param <T> 数据类型
 */
@Data
public class PageResponse<T> implements Serializable {

    private static final long serialVersionUID = 1L;

    /**
     * 数据列表
     */
    private List<T> list;

    /**
     * 总记录数
     */
    private long total;

    /**
     * 当前页码
     */
    private int page;

    /**
     * 每页数量
     */
    private int size;

    /**
     * 总页数
     */
    private int totalPages;

    /**
     * 是否有下一页
     */
    private boolean hasNext;

    /**
     * 是否有上一页
     */
    private boolean hasPrevious;

    public PageResponse() {
        this.list = Collections.emptyList();
        this.total = 0;
        this.page = 1;
        this.size = 10;
        this.totalPages = 0;
        this.hasNext = false;
        this.hasPrevious = false;
    }

    public PageResponse(List<T> list, long total, int page, int size) {
        this.list = list;
        this.total = total;
        this.page = page;
        this.size = size;
        this.totalPages = (int) Math.ceil((double) total / size);
        this.hasNext = page < totalPages;
        this.hasPrevious = page > 1;
    }

    /**
     * 创建空分页响应
     */
    public static <T> PageResponse<T> empty() {
        return new PageResponse<>();
    }

    /**
     * 创建空分页响应
     */
    public static <T> PageResponse<T> empty(int page, int size) {
        PageResponse<T> response = new PageResponse<>();
        response.setPage(page);
        response.setSize(size);
        return response;
    }
}
