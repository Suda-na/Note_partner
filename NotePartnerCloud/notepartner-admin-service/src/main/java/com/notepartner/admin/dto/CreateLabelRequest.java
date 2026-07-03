package com.notepartner.admin.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class CreateLabelRequest {
    @NotBlank(message = "标签名不能为空")
    private String name;

    private String importance; // "important" or "normal"
    private Long userId;
}
