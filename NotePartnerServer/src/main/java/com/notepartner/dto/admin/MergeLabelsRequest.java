package com.notepartner.dto.admin;

import java.util.List;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

@Data
public class MergeLabelsRequest {
    
    @NotEmpty(message = "请选择要合并的标签")
    private List<Long> labelIds;
    
    @NotNull(message = "请选择主标签")
    private Long primaryLabelId; // 合并后的主标签ID
}
