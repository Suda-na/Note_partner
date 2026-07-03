package com.notepartner.admin.config;

import java.net.ConnectException;
import java.util.NoSuchElementException;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

import com.notepartner.common.result.R;
import com.notepartner.common.result.ResultCode;

import feign.FeignException;
import lombok.extern.slf4j.Slf4j;

/**
 * Admin-service 本地异常处理器
 * 补充 common 模块的 GlobalExceptionHandler，针对 Feign 调用失败和业务异常提供更精细的响应。
 */
@Slf4j
@RestControllerAdvice
public class AdminExceptionHandler {

    @ExceptionHandler(NoSuchElementException.class)
    public ResponseEntity<R<Void>> handleNotFound(NoSuchElementException e) {
        log.warn("资源不存在: {}", e.getMessage());
        return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(R.fail(ResultCode.NOT_FOUND.getCode(), e.getMessage()));
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<R<Void>> handleIllegalArgument(IllegalArgumentException e) {
        log.warn("参数错误: {}", e.getMessage());
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(R.fail(ResultCode.VALIDATE_ERROR.getCode(), e.getMessage()));
    }

    @ExceptionHandler(ConnectException.class)
    public ResponseEntity<R<Void>> handleConnectException(ConnectException e) {
        log.error("下游服务连接失败: {}", e.getMessage());
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .body(R.fail(503, "下游服务暂时不可用，请稍后重试"));
    }

    @ExceptionHandler(FeignException.class)
    public ResponseEntity<R<Void>> handleFeignException(FeignException e) {
        log.error("Feign 调用失败: status={}, message={}", e.status(), e.getMessage());
        int status = e.status();
        if (status == 404) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(R.fail(ResultCode.NOT_FOUND.getCode(), "请求的资源不存在"));
        }
        if (status >= 400 && status < 500) {
            return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                    .body(R.fail(ResultCode.VALIDATE_ERROR.getCode(), "下游服务请求错误"));
        }
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .body(R.fail(503, "下游服务暂时不可用"));
    }

    @ExceptionHandler(RuntimeException.class)
    public ResponseEntity<R<Void>> handleRuntimeException(RuntimeException e) {
        log.error("管理后台运行时异常: {}", e.getMessage(), e);
        String message = e.getMessage() != null ? e.getMessage() : "操作失败";
        if (message.contains("不存在") || message.contains("not found")) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(R.fail(ResultCode.NOT_FOUND.getCode(), message));
        }
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(R.fail(ResultCode.INTERNAL_SERVER_ERROR.getCode(), message));
    }
}
