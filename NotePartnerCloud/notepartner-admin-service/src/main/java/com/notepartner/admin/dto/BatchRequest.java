package com.notepartner.admin.dto;

import jakarta.validation.constraints.NotEmpty;
import lombok.*;

import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class BatchRequest {
    @NotEmpty(message = "ID列表不能为空")
    private List<Long> ids;
}