import { Middleware } from "@reduxjs/toolkit";
import { AUTH_STORAGE_KEY, setAuthUserData, updateAuthUserData } from "./auth/authSlice";

/**
 * 认证状态持久化中间件
 * 将 localStorage 副作用从 reducer 中剥离，保持 reducer 纯函数特性，便于测试。
 * - setAuthUserData: 登录成功时持久化用户数据，登出/未登录时清除
 * - updateAuthUserData: 已登录状态下同步更新持久化数据
 */
export const authStorageMiddleware: Middleware = (storeAPI) => (next) => (action) => {
  const result = next(action);

  if (setAuthUserData.match(action)) {
    const payload = action.payload;
    try {
      if (payload.loginSuccess) {
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(payload.authUserData));
      } else {
        localStorage.removeItem(AUTH_STORAGE_KEY);
      }
    } catch (e) {
      console.warn("[authStorageMiddleware] 持久化认证状态失败:", e);
    }
  } else if (updateAuthUserData.match(action)) {
    const state = storeAPI.getState().auth;
    try {
      if (state.loginSuccess) {
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(state.authUserData));
      }
    } catch (e) {
      console.warn("[authStorageMiddleware] 更新持久化认证状态失败:", e);
    }
  }

  return result;
};
