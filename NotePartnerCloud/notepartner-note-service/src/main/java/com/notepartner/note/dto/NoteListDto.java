package com.notepartner.note.dto;

import java.time.LocalDateTime;
import java.util.List;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * 步骤 7：轻量级列表 DTO
 * 包含列表展示所需字段，包括 listItems（批量查询避免 N+1）
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class NoteListDto {
    private Long id;
    private String title;
    private String contentPreview;  // 截断的内容预览
    private String color;
    private Boolean isPinned;
    private Boolean isArchived;
    private Boolean isTrashed;
    private LocalDateTime reminder;
    private String createdBy;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
    private Integer collaboratorCount;
    private Integer labelCount;
    private Boolean hasImages;
    private Boolean hasListItems;
    private List<ListItemsDto> listItems;
    private Long folderId;
}

