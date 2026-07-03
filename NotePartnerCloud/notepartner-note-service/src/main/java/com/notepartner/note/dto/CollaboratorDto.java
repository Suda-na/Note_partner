package com.notepartner.note.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class CollaboratorDto {

	private Long id;

	private String name;

	private String email;

	private String profilePicture;

}

