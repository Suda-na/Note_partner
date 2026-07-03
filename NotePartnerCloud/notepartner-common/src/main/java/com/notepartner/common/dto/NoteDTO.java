package com.notepartner.common.dto;

import lombok.Data;

import java.io.Serializable;
import java.time.LocalDateTime;
import java.util.List;

/**
 * 笔记数据传输对象
 */
@Data
public class NoteDTO implements Serializable {

    private static final long serialVersionUID = 1L;

    /**
     * 笔记ID
     */
    private Long id;

    /**
     * 笔记标题
     */
    private String title;

    /**
     * 笔记内容
     */
    private String content;

    /**
     * 笔记摘要
     */
    private String summary;

    /**
     * 所有者用户ID
     */
    private Long userId;

    /**
     * 所有者用户名
     */
    private String username;

    /**
     * 是否已归档
     */
    private boolean archived;

    /**
     * 是否已删除（回收站）
     */
    private boolean trashed;

    /**
     * 是否置顶
     */
    private boolean pinned;

    /**
     * 是否有提醒
     */
    private boolean hasReminder;

    /**
     * 提醒时间
     */
    private LocalDateTime reminderTime;

    /**
     * 创建时间
     */
    private LocalDateTime createdAt;

    /**
     * 更新时间
     */
    private LocalDateTime updatedAt;

    /**
     * 标签ID列表
     */
    private List<Long> labelIds;

    /**
     * 标签名称列表
     */
    private List<String> labelNames;

    /**
     * 协作者数量
     */
    private int collaboratorCount;

    /**
     * 图片数量
     */
    private int imageCount;

    /**
     * 列表项数量
     */
    private int listItemCount;
}