import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { UserDetailsType } from "userstypes";

import { AuthStoreType } from "authtypes";

export const AUTH_STORAGE_KEY = "npUser";

// 从 localStorage 恢复初始认证状态（参考管理端方案）
const getInitialAuthState = (): AuthStoreType => {
  try {
    const stored = localStorage.getItem(AUTH_STORAGE_KEY);
    if (stored) {
      const userData: UserDetailsType = JSON.parse(stored);
      return {
        authLoading: false,
        loginSuccess: true,
        logoutSuccess: false,
        authUserData: userData,
        authError: null,
      };
    }
  } catch (e) {
    // localStorage 解析失败，记录警告而非静默吞没
    console.warn("[authSlice] 解析 localStorage 认证状态失败:", e);
  }
  return {
    authLoading: false,
    loginSuccess: false,
    logoutSuccess: false,
    authUserData: {} as UserDetailsType,
    authError: null,
  };
};

const initialState: AuthStoreType = getInitialAuthState();

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setAuthUserData: (state, action: PayloadAction<AuthStoreType>) => {
      state.authUserData = action.payload.authUserData;
      state.loginSuccess = action.payload.loginSuccess;
      state.logoutSuccess = action.payload.logoutSuccess;
      state.authLoading = action.payload.authLoading;
      state.authError = action.payload.authError;
      // localStorage 持久化已迁移至 authStorageMiddleware，保持 reducer 纯净
    },
    updateAuthUserData: (state, action: PayloadAction<Partial<UserDetailsType>>) => {
      state.authUserData = { ...state.authUserData, ...action.payload };
      // localStorage 同步已迁移至 authStorageMiddleware
    },
    // 仅清除认证错误，不影响登录状态（修复关闭错误提示导致用户被登出的问题）
    clearAuthError: (state) => {
      state.authError = null;
    },
  },
});

export const { setAuthUserData, updateAuthUserData, clearAuthError } = authSlice.actions;

export default authSlice.reducer;
