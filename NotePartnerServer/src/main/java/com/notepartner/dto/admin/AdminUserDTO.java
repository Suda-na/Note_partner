package com.notepartner.dto.admin;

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
    private String role;
    private String profilePicture;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
    private Integer noteCount;
    private Integer labelCount;
}
