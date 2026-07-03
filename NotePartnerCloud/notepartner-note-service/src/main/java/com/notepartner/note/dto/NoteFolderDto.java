package com.notepartner.note.dto;

import java.time.LocalDateTime;
import java.util.List;
import com.fasterxml.jackson.annotation.JsonInclude;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class NoteFolderDto {

	private Long id;

	private String name;

	private Long parentId;

	private Long userId;

	private Integer sortOrder;

	private LocalDateTime createdAt;

	private LocalDateTime updatedAt;

	private List<NoteFolderDto> children;

	@JsonInclude(JsonInclude.Include.NON_NULL)
	private String path;

}
