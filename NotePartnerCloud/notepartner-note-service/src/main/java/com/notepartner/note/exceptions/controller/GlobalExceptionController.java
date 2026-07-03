package com.notepartner.note.exceptions.controller;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.AccountStatusException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import com.notepartner.note.exceptions.labels.LabelAlreadyExistException;
import com.notepartner.note.exceptions.labels.LabelNotDeletedException;
import com.notepartner.note.exceptions.labels.LabelNotFoundException;
import com.notepartner.note.exceptions.labels.LabelNotPersistedException;
import com.notepartner.note.exceptions.labels.LabelNotUpdatedException;
import com.notepartner.note.exceptions.labels.LabelsNotFoundException;
import com.notepartner.note.exceptions.notes.CollaboratorAlreadyExistException;
import com.notepartner.note.exceptions.notes.CollaboratorDoesNotExistException;
import com.notepartner.note.exceptions.notes.CollaboratorNotAddedException;
import com.notepartner.note.exceptions.notes.CollaboratorNotDeletedException;
import com.notepartner.note.exceptions.notes.InvalidImageException;
import com.notepartner.note.exceptions.notes.NoteNotFoundException;
import com.notepartner.note.exceptions.notes.NoteNotPersistedException;
import com.notepartner.note.exceptions.notes.NoteNotUpdatedException;
import com.notepartner.note.exceptions.notes.NotesNotFoundException;
import com.notepartner.note.exceptions.notes.NoteAccessDeniedException;
import com.notepartner.note.exceptions.users.RegistrationException;
import com.notepartner.note.exceptions.users.UserAlreadyExistException;
import com.notepartner.note.exceptions.users.UserNotDeletedException;
import com.notepartner.note.exceptions.users.UserNotFoundException;
import com.notepartner.note.exceptions.ConflictException;
import com.notepartner.note.dto.ErrorResponse;
import com.notepartner.note.utility.ResponseErrorUtils;
import io.jsonwebtoken.security.SignatureException;
import lombok.extern.slf4j.Slf4j;

@RestControllerAdvice
@Slf4j
public class GlobalExceptionController {

	private ResponseEntity<ErrorResponse> buildErrorResponse(HttpStatus status, ResponseErrorUtils error,
			String message) {
		ErrorResponse errorResponse = new ErrorResponse(status.value(), error.name(), message);
		return ResponseEntity.status(status).body(errorResponse);
	}

	@ExceptionHandler(value = MethodArgumentNotValidException.class)
	public ResponseEntity<ErrorResponse> handleValidationException(MethodArgumentNotValidException exp) {
		String errorMessage = exp.getBindingResult().getFieldErrors().stream()
				.map(error -> error.getDefaultMessage())
				.findFirst()
				.orElse("请求参数验证失败");
		return buildErrorResponse(HttpStatus.BAD_REQUEST, ResponseErrorUtils.VALIDATION_ERROR, errorMessage);
	}

	@ExceptionHandler(value = BadCredentialsException.class)
	public ResponseEntity<ErrorResponse> handleBadCredentialsException(BadCredentialsException exp) {
		return buildErrorResponse(HttpStatus.UNAUTHORIZED, ResponseErrorUtils.USERNAME_OR_PASSWORD_INCORRECT,
				exp.getMessage());
	}

	@ExceptionHandler(value = AccountStatusException.class)
	public ResponseEntity<ErrorResponse> handleAccountStatusException(AccountStatusException exp) {
		return buildErrorResponse(HttpStatus.FORBIDDEN, ResponseErrorUtils.ACCOUNT_IS_LOCKED, exp.getMessage());
	}

	@ExceptionHandler(value = AccessDeniedException.class)
	public ResponseEntity<ErrorResponse> handleAccessDeniedException(AccessDeniedException exp) {
		return buildErrorResponse(HttpStatus.FORBIDDEN, ResponseErrorUtils.NOT_AUTHORIZED_TO_ACCESS,
				exp.getMessage());
	}

	@ExceptionHandler(value = SignatureException.class)
	public ResponseEntity<ErrorResponse> handleSignatureException(SignatureException exp) {
		return buildErrorResponse(HttpStatus.FORBIDDEN, ResponseErrorUtils.JWT_SIGNATURE_INVALID, exp.getMessage());
	}

	@ExceptionHandler(value = RegistrationException.class)
	public ResponseEntity<ErrorResponse> handleRegistrationException(RegistrationException exp) {
		return buildErrorResponse(HttpStatus.UNAUTHORIZED, ResponseErrorUtils.ERROR_PERSISTING_USER, exp.getMessage());
	}

	@ExceptionHandler(value = UserAlreadyExistException.class)
	public ResponseEntity<ErrorResponse> handleUserAlreadyExistException(UserAlreadyExistException exp) {
		return buildErrorResponse(HttpStatus.CONFLICT, ResponseErrorUtils.USER_ALREADY_EXIST, exp.getMessage());
	}

	@ExceptionHandler(value = UserNotFoundException.class)
	public ResponseEntity<ErrorResponse> handleUserNotFoundException(UserNotFoundException exp) {
		return buildErrorResponse(HttpStatus.NOT_FOUND, ResponseErrorUtils.USER_NOT_FOUND, exp.getMessage());
	}

	@ExceptionHandler(value = UserNotDeletedException.class)
	public ResponseEntity<ErrorResponse> handleUserNotDeletedException(UserNotDeletedException exp) {
		return buildErrorResponse(HttpStatus.INTERNAL_SERVER_ERROR, ResponseErrorUtils.USER_NOT_DELETED,
				exp.getMessage());
	}

	@ExceptionHandler(value = NoteNotFoundException.class)
	public ResponseEntity<ErrorResponse> noteNotFoundException(NoteNotFoundException exp) {
		return buildErrorResponse(HttpStatus.NOT_FOUND, ResponseErrorUtils.NOTE_NOT_FOUND, exp.getMessage());
	}

	@ExceptionHandler(value = NoteAccessDeniedException.class)
	public ResponseEntity<ErrorResponse> noteAccessDeniedException(NoteAccessDeniedException exp) {
		return buildErrorResponse(HttpStatus.FORBIDDEN, ResponseErrorUtils.NOTE_ACCESS_DENIED, exp.getMessage());
	}

	@ExceptionHandler(value = NotesNotFoundException.class)
	public ResponseEntity<ErrorResponse> notesNotFoundException(NotesNotFoundException exp) {
		return buildErrorResponse(HttpStatus.NOT_FOUND, ResponseErrorUtils.NOTES_NOT_FOUND, exp.getMessage());
	}

	@ExceptionHandler(value = NoteNotPersistedException.class)
	public ResponseEntity<ErrorResponse> noteNotPersistedException(NoteNotPersistedException exp) {
		return buildErrorResponse(HttpStatus.INTERNAL_SERVER_ERROR, ResponseErrorUtils.NOTE_PERSIST_ERROR,
				exp.getMessage());
	}

	@ExceptionHandler(value = NoteNotUpdatedException.class)
	public ResponseEntity<ErrorResponse> noteNotUpdatedException(NoteNotUpdatedException exp) {
		return buildErrorResponse(HttpStatus.INTERNAL_SERVER_ERROR, ResponseErrorUtils.NOTE_UPDATE_ERROR,
				exp.getMessage());
	}

	@ExceptionHandler(value = CollaboratorNotDeletedException.class)
	public ResponseEntity<ErrorResponse> collaboratorNotDeletedException(CollaboratorNotDeletedException exp) {
		return buildErrorResponse(HttpStatus.INTERNAL_SERVER_ERROR, ResponseErrorUtils.COLLABORATOR_DELETE_ERROR,
				exp.getMessage());
	}

	@ExceptionHandler(value = CollaboratorDoesNotExistException.class)
	public ResponseEntity<ErrorResponse> collaboratorDoesNotExistException(CollaboratorDoesNotExistException exp) {
		return buildErrorResponse(HttpStatus.NOT_FOUND, ResponseErrorUtils.COLLABORATOR_DOES_NOT_EXIST_ERROR,
				exp.getMessage());
	}

	@ExceptionHandler(value = CollaboratorNotAddedException.class)
	public ResponseEntity<ErrorResponse> collaboratorNotAddedException(CollaboratorNotAddedException exp) {
		return buildErrorResponse(HttpStatus.INTERNAL_SERVER_ERROR, ResponseErrorUtils.COLLABORATOR_ADD_ERROR,
				exp.getMessage());
	}

	@ExceptionHandler(value = CollaboratorAlreadyExistException.class)
	public ResponseEntity<ErrorResponse> collaboratorAlreadyExistException(CollaboratorAlreadyExistException exp) {
		return buildErrorResponse(HttpStatus.CONFLICT, ResponseErrorUtils.COLLABORATOR_ALREADY_EXIST_ERROR,
				exp.getMessage());
	}

	@ExceptionHandler(value = LabelNotFoundException.class)
	public ResponseEntity<ErrorResponse> handleLabelNotFoundException(LabelNotFoundException exp) {
		return buildErrorResponse(HttpStatus.NOT_FOUND, ResponseErrorUtils.LABELS_NOT_FOUND, exp.getMessage());
	}

	@ExceptionHandler(value = LabelsNotFoundException.class)
	public ResponseEntity<ErrorResponse> handleLabelsNotFoundException(LabelsNotFoundException exp) {
		return buildErrorResponse(HttpStatus.NOT_FOUND, ResponseErrorUtils.LABELS_NOT_FOUND, exp.getMessage());
	}

	@ExceptionHandler(value = LabelNotPersistedException.class)
	public ResponseEntity<ErrorResponse> handleLabelNotPersistedException(LabelNotPersistedException exp) {
		return buildErrorResponse(HttpStatus.INTERNAL_SERVER_ERROR, ResponseErrorUtils.LABEL_PERSIST_ERROR,
				exp.getMessage());
	}

	@ExceptionHandler(value = LabelNotDeletedException.class)
	public ResponseEntity<ErrorResponse> handleLabelNotDeletedException(LabelNotDeletedException exp) {
		return buildErrorResponse(HttpStatus.INTERNAL_SERVER_ERROR, ResponseErrorUtils.LABEL_DELETE_ERROR,
				exp.getMessage());
	}

	@ExceptionHandler(value = LabelNotUpdatedException.class)
	public ResponseEntity<ErrorResponse> handleLabelNotUpdatedException(LabelNotUpdatedException exp) {
		return buildErrorResponse(HttpStatus.INTERNAL_SERVER_ERROR, ResponseErrorUtils.LABEL_UPDATE_ERROR,
				exp.getMessage());
	}

	@ExceptionHandler(value = LabelAlreadyExistException.class)
	public ResponseEntity<ErrorResponse> handleLabelAlreadyExistException(LabelAlreadyExistException exp) {
		return buildErrorResponse(HttpStatus.CONFLICT, ResponseErrorUtils.LABEL_ALREADY_EXIST_ERROR, exp.getMessage());
	}

	@ExceptionHandler(value = InvalidImageException.class)
	public ResponseEntity<ErrorResponse> handleInvalidImageException(InvalidImageException exp) {
		return buildErrorResponse(HttpStatus.BAD_REQUEST, ResponseErrorUtils.INVALID_IMAGE_TYPE, exp.getMessage());
	}

	@ExceptionHandler(value = MaxUploadSizeExceededException.class)
	public ResponseEntity<ErrorResponse> handleMaxUploadSizeExceededException(MaxUploadSizeExceededException exp) {
		return buildErrorResponse(HttpStatus.BAD_REQUEST, ResponseErrorUtils.IMAGE_FILE_TOO_LARGE,
				"File size exceeds the maximum limit of 10MB");
	}

	@ExceptionHandler(value = ConflictException.class)
	public ResponseEntity<ErrorResponse> handleConflictException(ConflictException exp) {
		log.warn("Conflict: {}", exp.getMessage());
		return buildErrorResponse(HttpStatus.CONFLICT, ResponseErrorUtils.CONFLICT, exp.getMessage());
	}

	@ExceptionHandler(value = IllegalArgumentException.class)
	public ResponseEntity<ErrorResponse> handleIllegalArgumentException(IllegalArgumentException exp) {
		log.warn("Bad request: {}", exp.getMessage());
		return buildErrorResponse(HttpStatus.BAD_REQUEST, ResponseErrorUtils.BAD_REQUEST,
				exp.getMessage());
	}

	@ExceptionHandler(value = RuntimeException.class)
	public ResponseEntity<ErrorResponse> handleRuntimeException(RuntimeException exp) {
		// Seata 的 @GlobalTransactional 拦截器会把业务异常包装成 message 为
		// "try to proceed invocation error" 的 RuntimeException，导致前端只能看到通用 500。
		// 这里解包根因，恢复原本的业务异常响应。
		Throwable root = unwrapSeataWrapper(exp);
		if (root != exp) {
			log.error("Business exception wrapped by Seata", root);
			return handleUnwrappedBusinessException(root);
		}
		log.error("Unhandled RuntimeException", exp);
		return buildErrorResponse(HttpStatus.INTERNAL_SERVER_ERROR, ResponseErrorUtils.INTERNAL_SERVER_ERROR,
				exp.getMessage());
	}

	@ExceptionHandler(value = Exception.class)
	public ResponseEntity<ErrorResponse> handleGenericException(Exception exp) {
		log.error("An unexpected error occurred", exp);
		return buildErrorResponse(HttpStatus.INTERNAL_SERVER_ERROR, ResponseErrorUtils.INTERNAL_SERVER_ERROR,
				exp.getMessage());
	}

	private Throwable unwrapSeataWrapper(RuntimeException exp) {
		Throwable cause = exp.getCause();
		if (cause != null && RuntimeException.class.equals(exp.getClass())
				&& "try to proceed invocation error".equals(exp.getMessage())) {
			return getRootCause(cause);
		}
		return exp;
	}

	private Throwable getRootCause(Throwable t) {
		Throwable root = t;
		while (root.getCause() != null && root.getCause() != root) {
			root = root.getCause();
		}
		return root;
	}

	private ResponseEntity<ErrorResponse> handleUnwrappedBusinessException(Throwable root) {
		if (root instanceof NoteAccessDeniedException e) {
			return noteAccessDeniedException(e);
		}
		if (root instanceof NoteNotFoundException e) {
			return noteNotFoundException(e);
		}
		if (root instanceof NotesNotFoundException e) {
			return notesNotFoundException(e);
		}
		if (root instanceof NoteNotPersistedException e) {
			return noteNotPersistedException(e);
		}
		if (root instanceof NoteNotUpdatedException e) {
			return noteNotUpdatedException(e);
		}
		if (root instanceof CollaboratorAlreadyExistException e) {
			return collaboratorAlreadyExistException(e);
		}
		if (root instanceof CollaboratorDoesNotExistException e) {
			return collaboratorDoesNotExistException(e);
		}
		if (root instanceof CollaboratorNotAddedException e) {
			return collaboratorNotAddedException(e);
		}
		if (root instanceof CollaboratorNotDeletedException e) {
			return collaboratorNotDeletedException(e);
		}
		if (root instanceof UserNotFoundException e) {
			return handleUserNotFoundException(e);
		}
		if (root instanceof UserAlreadyExistException e) {
			return handleUserAlreadyExistException(e);
		}
		if (root instanceof LabelNotFoundException e) {
			return handleLabelNotFoundException(e);
		}
		if (root instanceof LabelsNotFoundException e) {
			return handleLabelsNotFoundException(e);
		}
		if (root instanceof LabelAlreadyExistException e) {
			return handleLabelAlreadyExistException(e);
		}
		if (root instanceof LabelNotPersistedException e) {
			return handleLabelNotPersistedException(e);
		}
		if (root instanceof LabelNotUpdatedException e) {
			return handleLabelNotUpdatedException(e);
		}
		if (root instanceof LabelNotDeletedException e) {
			return handleLabelNotDeletedException(e);
		}
		if (root instanceof IllegalArgumentException e) {
			return handleIllegalArgumentException(e);
		}
		if (root instanceof ConflictException e) {
			return handleConflictException(e);
		}
		return buildErrorResponse(HttpStatus.INTERNAL_SERVER_ERROR, ResponseErrorUtils.INTERNAL_SERVER_ERROR,
				root.getMessage());
	}

}

