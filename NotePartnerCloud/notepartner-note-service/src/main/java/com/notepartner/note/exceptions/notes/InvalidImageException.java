package com.notepartner.note.exceptions.notes;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class InvalidImageException extends RuntimeException {

	private static final long serialVersionUID = 1L;

	private String message;

	public InvalidImageException() {
		super();
	}

	public InvalidImageException(String message) {
		this.message = message;
	}

}

