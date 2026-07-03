package com.notepartner.label.exceptions;

import com.notepartner.common.result.ResultCode;
import com.notepartner.common.exception.BusinessException;

public class LabelNotFoundException extends BusinessException {

	public LabelNotFoundException() {
		super(ResultCode.LABEL_NOT_FOUND);
	}

	public LabelNotFoundException(String message) {
		super(ResultCode.LABEL_NOT_FOUND, message);
	}
}