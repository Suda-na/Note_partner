package com.notepartner.dto.admin;

import java.time.LocalDateTime;
import java.util.List;
import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AdminNoteDTO {
    private Long id;
    private String title;
    private String content;           // 完整内容（详情接口）
    private String contentPreview;    // 内容预览（列表接口）
    private String createdBy;
    private Long createdById;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
    private Integer collaboratorCount;
    private Integer labelCount;
    private List<String> labelNames;  // 标签名列表
    private List<CollaboratorInfo> collaborators; // 协作者列表（详情模式）
    private List<String> images;      // 图片列表（详情模式）
    private List<ListItemInfo> listItems; // 待办事项列表（详情模式）
    @JsonProperty("isTrashed")
    private boolean isTrashed;
    private LocalDateTime trashedAt;
    @JsonProperty("isArchived")
    private boolean isArchived;
    private LocalDateTime archivedAt;
    private Long folderId;
    private String folderName;
    private String folderPath;

    /** 协作者简要信息 */
    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class CollaboratorInfo {
        private Long id;
        private String name;
    }

    /** 待办事项简要信息 */
    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class ListItemInfo {
        private Long id;
        private String content;
        @JsonProperty("isDone")
        private boolean isDone;
        private int orderIndex;
    }
}
