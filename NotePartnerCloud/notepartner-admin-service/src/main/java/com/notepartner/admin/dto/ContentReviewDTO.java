package com.notepartner.admin.dto;

import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ContentReviewDTO {
    private String content;
    private String reviewType; // normal, spam, inappropriate, plagiarism
    private double confidence;
    private String reason;
}
