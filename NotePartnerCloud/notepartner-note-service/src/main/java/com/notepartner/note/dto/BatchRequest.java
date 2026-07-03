package com.notepartner.note.dto;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import java.util.List;

/**
 * 通用批量操作请求DTO，前端统一使用 { ids: [...] } 格式
 */
public record BatchRequest(
        @NotEmpty(message = "ID列表不能为空")
        @Size(max = 1000, message = "单次批量操作最多1000条记录")
        List<Long> ids
) {}

