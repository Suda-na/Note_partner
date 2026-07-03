package com.notepartner.note.exceptions.notes;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class NoteAccessDeniedException extends RuntimeException {

	private static final long serialVersionUID = 1L;

	private String message;

	public NoteAccessDeniedException() {
		super();
	}

	public NoteAccessDeniedException(String message) {
		this.message = message;
	}

}

