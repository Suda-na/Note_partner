import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import tokenManager from '../utils/tokenManager';
import crossTabSession from '../utils/crossTabSession';

interface AdminUser {
  id: number;
  fullName: string;
  email: string;
  role: string;
  profilePicture?: string;
}

interface AuthState {
  user: AdminUser | null;
  isAuthenticated: boolean;
  isRefreshingToken: boolean;
  // 是否已完成启动时的会话校验（避免直接信任 localStorage）
  isInitialized: boolean;
}

function loadUserFromStorage(): AdminUser | null {
  try {
    return JSON.parse(localStorage.getItem('adminUser') || 'null');
  } catch {
    localStorage.removeItem('adminUser');
    return null;
  }
}

const initialState: AuthState = {
  // 保留 localStorage 中的 user 用于初始化时展示，但不直接信任为已认证
  user: loadUserFromStorage(),
  isAuthenticated: false,
  isRefreshingToken: false,
  isInitialized: false,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials: (state, action: PayloadAction<AdminUser>) => {
      state.user = action.payload;
      state.isAuthenticated = true;
      localStorage.setItem('adminUser', JSON.stringify(action.payload));
      
      // 通知其他标签页登录事件
      crossTabSession.notifyLogin(action.payload);
    },
    logout: (state) => {
      state.user = null;
      state.isAuthenticated = false;
      state.isRefreshingToken = false;
      localStorage.removeItem('adminUser');

      // 停止Token自动刷新
      tokenManager.stopAutoRefresh();
      tokenManager.resetRefreshState();
      
      // 通知其他标签页登出事件
      crossTabSession.notifyLogout();
    },
    setRefreshingToken: (state, action: PayloadAction<boolean>) => {
      state.isRefreshingToken = action.payload;
    },
    // 启动时会话校验完成：根据后端校验结果设置认证状态
    initAuth: (state, action: PayloadAction<{ user: AdminUser | null; isAuthenticated: boolean }>) => {
      state.user = action.payload.user;
      state.isAuthenticated = action.payload.isAuthenticated;
      state.isInitialized = true;
      if (action.payload.user) {
        localStorage.setItem('adminUser', JSON.stringify(action.payload.user));
      } else {
        localStorage.removeItem('adminUser');
      }
    },
    // 从其他标签页同步登出
    syncLogout: (state) => {
      state.user = null;
      state.isAuthenticated = false;
      state.isRefreshingToken = false;
      state.isInitialized = true;
      localStorage.removeItem('adminUser');

      // 停止Token自动刷新
      tokenManager.stopAutoRefresh();
      tokenManager.resetRefreshState();
    },
    // 从其他标签页同步登录
    syncLogin: (state, action: PayloadAction<AdminUser>) => {
      state.user = action.payload;
      state.isAuthenticated = true;
      localStorage.setItem('adminUser', JSON.stringify(action.payload));
    },
  },
});

export const { setCredentials, logout, setRefreshingToken, initAuth, syncLogout, syncLogin } = authSlice.actions;
export default authSlice.reducer;
