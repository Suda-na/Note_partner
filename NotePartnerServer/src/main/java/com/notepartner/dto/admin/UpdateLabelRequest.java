package com.notepartner.dto.admin;

import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class UpdateLabelRequest {
    
    @Size(max = 50, message = "标签名称不能超过50个字符")
    private String name;
    
    private Boolean isImportant;
    
    private String importance; // "normal", "important"
}
