package com.notepartner.admin.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class KeywordRuleDTO {

    private Long id;

    @NotBlank(message = "规则类型不能为空")
    private String ruleType;

    @NotBlank(message = "标题不能为空")
    private String title;

    private String description;

    @NotEmpty(message = "关键词不能为空")
    private List<String> keywords;

    private String color;

    @NotNull(message = "启用状态不能为空")
    private Boolean enabled;

    private Integer sortOrder;

    private LocalDateTime createdAt;

    private LocalDateTime updatedAt;
}
