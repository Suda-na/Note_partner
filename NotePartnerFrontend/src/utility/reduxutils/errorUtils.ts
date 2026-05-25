import { SerializedError } from "@reduxjs/toolkit";
import { FetchBaseQueryError } from "@reduxjs/toolkit/query";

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

    if ("data" in err && err.data) {
      const data = err.data as Record<string, unknown>;
      if (typeof data === "string") {
        return data;
      }
      if (typeof data === "object" && data !== null) {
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
