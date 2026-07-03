import {
  BaseQueryFn,
  FetchArgs,
  FetchBaseQueryError,
  fetchBaseQuery,
} from "@reduxjs/toolkit/query/react";
import tokenManager from "../utility/tokenManager";
import { logApiError } from "../utility/errorLogger";

/**
 * 创建带 401 自动刷新 Token 的基础查询工厂函数
 * 每个 RTK Query API 调用时传入自己的 baseUrl，确保：
 * - TOKEN-01: Access Token 过期自动刷新
 * - TOKEN-02: Refresh Token 过期跳转登录页
 * - TOKEN-03: 并发请求只刷新一次
 * - ERROR-01: 记录API错误到日志系统
 */
export const createBaseQueryWithReauth = (
  baseUrl: string
): BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> => {
  const baseQuery = fetchBaseQuery({
    baseUrl,
    credentials: "include",
    mode: "cors",
  });

  return async (args, api, extraOptions) => {
    // 首次请求
    let result = await baseQuery(args, api, extraOptions);

    // 仅对 401 触发 Token 刷新（403 表示已认证但无权限，刷新 Token 不会改变权限）
    // 排除登录/注册/刷新/忘记密码/验证码/重置密码等认证端点，避免刷新死循环
    if (result.error && result.error.status === 401) {
      const url = typeof args === "string" ? args : args.url;
      // args.url 为相对路径（baseUrl 已含 /auth 前缀），按相对路径匹配
      const isAuthEndpoint =
        url?.includes("/login") ||
        url?.includes("/signup") ||
        url?.includes("/refresh-token") ||
        url?.includes("/forgot") ||
        url?.includes("/verify-otp") ||
        url?.includes("/reset-password") ||
        url?.includes("/send-register-code");

      if (!isAuthEndpoint) {
        // TOKEN-03: 如果正在刷新，等待刷新完成
        if (tokenManager.isRefreshing()) {
          const success = await tokenManager.addPendingRequest();
          if (success) {
            // 刷新成功，重试原请求
            result = await baseQuery(args, api, extraOptions);
          }
        } else {
          // TOKEN-01: 尝试刷新 Token
          const success = await tokenManager.refreshToken();
          if (success) {
            // 刷新成功，重试原请求
            result = await baseQuery(args, api, extraOptions);
          }
          // TOKEN-02: 刷新失败已在 tokenManager 中跳转登录页
        }
      }
    }

    // ERROR-01: 记录API错误到日志系统
    if (result.error) {
      const url = typeof args === "string" ? args : args.url;
      const statusCode = typeof result.error.status === 'number' ? result.error.status : undefined;
      logApiError(result.error, url, statusCode);
    }

    return result;
  };
};
