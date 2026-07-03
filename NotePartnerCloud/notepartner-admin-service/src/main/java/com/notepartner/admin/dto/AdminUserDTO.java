package com.notepartner.admin.dto;

import java.time.LocalDateTime;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AdminUserDTO {
    private Long id;
    private String fullName;
    private String email;
    private String status;
    private Integer role;
    private String profilePicture;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
    private Long noteCount;
    private Integer labelCount;
}
