import { SerializedError } from "@reduxjs/toolkit";
import { FetchBaseQueryError } from "@reduxjs/toolkit/query";
import { ErrorCode } from "../ErrorCodes";
import { logApiError } from "../errorLogger";

export interface ErrorInfo {
  message: string;
  code?: string;
  statusCode?: number;
  severity: 'low' | 'medium' | 'high' | 'critical';
  userMessage: string;
}

export const extractErrorMessage = (
  error: FetchBaseQueryError | SerializedError | unknown
): string => {
  if (!error) {
    return "发生未知错误";
  }

  if (typeof error === "string") {
    return error;
  }

  if (error instanceof Error) {
    return error.message || "发生错误";
  }

  if (typeof error === "object" && error !== null) {
    const err = error as Record<string, unknown>;

    // axios 错误形态：error.response.data.{object|message|error}
    if ("response" in err && err.response && typeof err.response === "object") {
      const response = err.response as Record<string, unknown>;
      if ("data" in response && response.data) {
        const data = response.data as Record<string, unknown>;
        if (typeof data === "string") {
          return data;
        }
        if (typeof data === "object" && data !== null) {
          // 后端 SuccessResponse 包装：{ object: ..., message: ..., status: ... }
          if ("object" in data && typeof data.object === "string") {
            return data.object;
          }
          if ("message" in data && typeof data.message === "string") {
            return data.message;
          }
          if ("error" in data && typeof data.error === "string") {
            return data.error;
          }
          if ("msg" in data && typeof data.msg === "string") {
            return data.msg;
          }
        }
      }
      // axios 网络错误 / 超时
      if ("status" in response) {
        const status = response.status;
        if (status === 0 || status === undefined) {
          return "网络连接失败，请检查网络";
        }
      }
    }

    // RTK Query 错误形态：error.data.{message|error|msg}
    if ("data" in err && err.data) {
      const data = err.data as Record<string, unknown>;
      if (typeof data === "string") {
        return data;
      }
      if (typeof data === "object" && data !== null) {
        if ("object" in data && typeof data.object === "string") {
          return data.object;
        }
        if ("message" in data && typeof data.message === "string") {
          return data.message;
        }
        if ("error" in data && typeof data.error === "string") {
          return data.error;
        }
        if ("msg" in data && typeof data.msg === "string") {
          return data.msg;
        }
      }
    }

    if ("message" in err && typeof err.message === "string") {
      return err.message;
    }

    if ("error" in err && typeof err.error === "string") {
      return err.error;
    }

    if ("status" in err) {
      const status = err.status;
      if (typeof status === "number") {
        const statusMessages: Record<number, string> = {
          400: "请求参数错误",
          401: "未授权，请重新登录",
          403: "拒绝访问",
          404: "资源不存在",
          500: "服务器内部错误",
          502: "网关错误",
          503: "服务不可用",
        };
        return statusMessages[status] || `请求失败 (${status})`;
      }
      if (typeof status === "string") {
        return `请求失败：${status}`;
      }
    }
  }

  return "发生未知错误";
};

export const extractErrorFromObject = (
  error: FetchBaseQueryError | SerializedError
): string => {
  return extractErrorMessage(error);
};

// 增强的错误信息提取
export const extractErrorInfo = (
  error: FetchBaseQueryError | SerializedError | unknown
): ErrorInfo => {
  const message = extractErrorMessage(error);
  let code: string | undefined;
  let statusCode: number | undefined;
  let severity: ErrorInfo['severity'] = 'medium';
  let userMessage = message;

  if (typeof error === "object" && error !== null) {
    const err = error as Record<string, unknown>;

    // 提取错误码
    if ("data" in err && err.data && typeof err.data === "object") {
      const data = err.data as Record<string, unknown>;
      if ("errorCode" in data && typeof data.errorCode === "string") {
        code = data.errorCode;
      }
    }

    // 提取状态码
    if ("status" in err && typeof err.status === "number") {
      statusCode = err.status;

      // 根据状态码调整严重程度和用户消息
      switch (statusCode) {
        case 400:
          severity = 'low';
          userMessage = "请求参数错误，请检查输入";
          break;
        case 401:
          severity = 'medium';
          userMessage = "登录已过期，请重新登录";
          break;
        case 403:
          severity = 'medium';
          userMessage = "没有权限执行此操作";
          break;
        case 404:
          severity = 'low';
          userMessage = "请求的资源不存在";
          break;
        case 500:
          severity = 'high';
          userMessage = "服务器内部错误，请稍后重试";
          break;
        case 502:
        case 503:
          severity = 'high';
          userMessage = "服务暂时不可用，请稍后重试";
          break;
      }
    }
  }

  // 根据错误码调整用户消息
  if (code) {
    switch (code) {
      case ErrorCode.JWT_TOKEN_EXPIRED:
      case ErrorCode.REFRESH_TOKEN_EXPIRED:
        userMessage = "登录已过期，请重新登录";
        severity = 'medium';
        break;
      case ErrorCode.ACCOUNT_IS_LOCKED:
        userMessage = "账户已被锁定，请联系管理员";
        severity = 'high';
        break;
      case ErrorCode.USERNAME_OR_PASSWORD_INCORRECT:
        userMessage = "用户名或密码错误";
        severity = 'low';
        break;
      case ErrorCode.NOTE_NOT_FOUND:
        userMessage = "笔记不存在或已被删除";
        severity = 'low';
        break;
      case ErrorCode.USER_ALREADY_EXIST:
        userMessage = "用户已存在";
        severity = 'low';
        break;
      case ErrorCode.INTERNAL_SERVER_ERROR:
        userMessage = "服务器内部错误，请稍后重试";
        severity = 'high';
        break;
    }
  }

  // 记录错误日志
  logApiError(error, undefined, statusCode);

  return {
    message,
    code,
    statusCode,
    severity,
    userMessage,
  };
};

// 根据错误类型获取用户友好的错误消息
export const getUserFriendlyMessage = (
  error: FetchBaseQueryError | SerializedError | unknown
): string => {
  const errorInfo = extractErrorInfo(error);
  return errorInfo.userMessage;
};
