package com.notepartner.note.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ResetPasswordRequest {

    @NotBlank(message = "邮箱不能为空")
    @Email(message = "邮箱地址无效")
    private String email;

    @Size(min = 6, max = 6, message = "验证码必须为6位")
    private String otp;

    @NotBlank(message = "新密码不能为空")
    @Size(min = 8, max = 16, message = "新密码长度必须为8-16位")
    @Pattern(regexp = "^(?=.*\\d)(?=.*[a-z])(?=.*[A-Z])(?=.*[\\W_])(?!.*\\s).{8,16}$",
             message = "新密码必须包含数字、小写字母、大写字母、特殊字符，不能有空格")
    private String newPassword;
}

