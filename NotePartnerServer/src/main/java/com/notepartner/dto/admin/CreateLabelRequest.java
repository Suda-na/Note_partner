package com.notepartner.dto.admin;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class CreateLabelRequest {
    
    @NotBlank(message = "标签名称不能为空")
    @Size(max = 50, message = "标签名称不能超过50个字符")
    private String name;
    
    private boolean isImportant = false;
    
    private String importance; // "normal", "important"
    
    private Long userId; // 管理员创建时可指定用户
}
