package com.notepartner.note.exceptions.notes;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class NoteNotUpdatedException extends RuntimeException {
	private static final long serialVersionUID = 1L;

	private String message;

	public NoteNotUpdatedException() {
		super();
	}

	public NoteNotUpdatedException(String message) {
		// 必须调用 super(message)，否则父类 detailMessage 为 null，
		// 导致日志/堆栈中异常消息丢失（之前异常消息为 null 的根因之一）
		super(message);
		this.message = message;
	}

	public NoteNotUpdatedException(String message, Throwable cause) {
		// 保留原始异常 cause，便于排查真正的错误（如 NPE）
		super(message, cause);
		this.message = message;
	}
}

