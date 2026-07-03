package com.notepartner.dto.admin;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Size;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UpdateUserInfoRequest {
    
    @Size(min = 2, max = 50, message = "姓名长度必须在2-50个字符之间")
    private String fullName;
    
    @Email(message = "邮箱格式不正确")
    private String email;
}
