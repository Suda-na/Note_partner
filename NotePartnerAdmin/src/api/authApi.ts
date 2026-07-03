import adminApi from './adminApi';
import tokenManager from '../utils/tokenManager';

// ==================== 类型定义 (3.8) ====================

export interface AdminUserResponse {
  id: number;
  fullName: string;
  email: string;
  role: number | string;
  status: string;
  profilePicture?: string;
  expiresIn?: number;
}

export const adminLogin = async (email: string, password: string) => {
  const response = await adminApi.post<AdminUserResponse>('/auth/admin/login', { username: email, password });

  // 登录成功后，如果响应中包含过期时间，启动自动刷新
  // adminApi 响应拦截器会解包 R<T>，将 expiresIn 保留在 _rawResponse 中
  const rawResponse = (response as any)._rawResponse;
  const expiresIn = rawResponse?.expiresIn ?? response.data?.expiresIn;
  if (expiresIn) {
    tokenManager.startAutoRefresh(expiresIn);
  }

  return response;
};

export const adminSignup = (fullName: string, email: string, password: string, confirmPassword: string) =>
  adminApi.post<AdminUserResponse>('/auth/admin/signup', { fullName, email, password, confirmPassword });

// 3.9: 重命名 getProfile 为 validateSession，与端点 /auth/validate 对齐
export const validateSession = () =>
  adminApi.get<AdminUserResponse>('/auth/validate');

// 保留向后兼容的别名
export const getProfile = validateSession;

export const logout = async () => {
  try {
    await adminApi.delete<void>('/auth/logout');
  } finally {
    // 停止自动刷新
    tokenManager.stopAutoRefresh();
    tokenManager.resetRefreshState();
  }
};

export const refreshToken = () =>
  adminApi.post<{ token: string }>('/auth/refresh-token');

export const adminForgotPassword = (email: string) =>
  adminApi.post<boolean>('/auth/forgot', null, { params: { email } });

export const adminVerifyOtp = (email: string, otp: string) =>
  adminApi.post<boolean>('/auth/verify-otp', null, { params: { email, otp } });

export const adminResetPassword = (email: string, otp: string, newPassword: string) =>
  adminApi.post<void>('/auth/reset-password', { email, otp, newPassword });
