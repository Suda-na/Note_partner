package com.notepartner.admin.dto;

import lombok.*;

import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AdminNoteDTO {
    private Long id;
    private String title;
    private String contentPreview;
    private String creatorName;
    private Long creatorId;
    private long collaboratorCount;
    private long labelCount;
    private boolean isTrashed;
    private boolean isArchived;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
