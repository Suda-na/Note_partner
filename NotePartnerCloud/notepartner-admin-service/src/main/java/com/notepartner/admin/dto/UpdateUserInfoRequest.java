package com.notepartner.admin.dto;

import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class UpdateUserInfoRequest {
    private String fullName;
    private String email;
}
