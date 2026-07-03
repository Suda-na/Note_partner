package com.notepartner.dto.admin;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class UpdateUserRoleRequest {
    @NotBlank(message = "角色不能为空")
    @Pattern(regexp = "^(SUPER_ADMIN|ADMIN|USER)$", message = "无效的角色值，可选: SUPER_ADMIN, ADMIN, USER")
    private String role;
}
