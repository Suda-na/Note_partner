package com.notepartner.note.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ChangePasswordRequest {

    @NotBlank(message = "当前密码不能为空")
    private String currentPassword;

    @NotBlank(message = "新密码不能为空")
    @Size(min = 8, max = 16, message = "新密码长度必须为8-16位")
    @Pattern(regexp = "^(?=.*\\d)(?=.*[a-z])(?=.*[A-Z])(?=.*[\\W_])(?!.*\\s).{8,16}$",
             message = "新密码必须包含数字、小写字母、大写字母、特殊字符，不能有空格")
    private String newPassword;

    @Size(min = 6, max = 6, message = "验证码必须为6位")
    private String verificationCode;
}

