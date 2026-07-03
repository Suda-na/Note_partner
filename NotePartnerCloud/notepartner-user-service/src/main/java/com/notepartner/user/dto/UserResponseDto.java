package com.notepartner.user.dto;

import java.time.LocalDateTime;
import com.notepartner.common.enums.UserStatus;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class UserResponseDto {

	private Long id;
	
	private String fullName;

	private String email;

	private UserStatus status;

	private Integer role;

	private LocalDateTime createdAt;

	private LocalDateTime updatedAt;

	private String profilePicture;

	// 通过Feign调用笔记服务获取的笔记数量
	private Long noteCount;

}