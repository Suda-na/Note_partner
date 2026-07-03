package com.notepartner.label.exceptions;

import com.notepartner.common.result.ResultCode;
import com.notepartner.common.exception.BusinessException;

public class LabelAlreadyExistException extends BusinessException {

	public LabelAlreadyExistException() {
		super(ResultCode.LABEL_ALREADY_EXISTS);
	}

	public LabelAlreadyExistException(String message) {
		super(ResultCode.LABEL_ALREADY_EXISTS, message);
	}
}