package com.notepartner.admin.dto;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import lombok.*;

import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class MergeLabelsRequest {
    @NotEmpty(message = "标签ID列表不能为空")
    private List<Long> labelIds;

    @NotNull(message = "主标签ID不能为空")
    private Long primaryLabelId;
}
