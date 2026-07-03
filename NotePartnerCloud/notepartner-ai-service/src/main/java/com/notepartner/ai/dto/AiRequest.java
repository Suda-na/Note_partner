package com.notepartner.ai.dto;

import lombok.Data;
import lombok.AllArgsConstructor;
import lombok.NoArgsConstructor;

@Data
@AllArgsConstructor
@NoArgsConstructor
public class AiRequest {
    private String content;
    private Integer maxLength;
    private String targetLang;
    private String existingLabels;
}