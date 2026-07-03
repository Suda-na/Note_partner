package com.notepartner.admin.dto;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import lombok.*;

import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class BatchStatusRequest {
    @NotEmpty(message = "用户ID列表不能为空")
    private List<Long> ids;

    @NotNull(message = "状态不能为空")
    private String status;
}
