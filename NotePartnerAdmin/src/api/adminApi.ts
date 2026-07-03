import axios, { type AxiosError, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios';
import tokenManager from '../utils/tokenManager';
import networkMonitor from '../utils/networkMonitor';

// ==================== 自定义错误类 (3.3) ====================

/**
 * API 错误类，继承自 Error，包含完整的错误上下文。
 * 解决普通对象 reject 导致丢失堆栈、instanceof Error 为 false 的问题。
 */
export class ApiError extends Error {
  public readonly status: number | undefined;
  public readonly userMessage: string;
  public readonly errorCode: string;
  public readonly originalError: AxiosError | undefined;

  constructor(params: {
    message: string;
    status?: number;
    userMessage: string;
    errorCode: string;
    originalError?: AxiosError;
  }) {
    super(params.message);
    this.name = 'ApiError';
    this.status = params.status;
    this.userMessage = params.userMessage;
    this.errorCode = params.errorCode;
    this.originalError = params.originalError;

    // 保持正确的原型链
    Object.setPrototypeOf(this, ApiError.prototype);
  }
}

// ==================== 可配置日志工具 (3.9) ====================

const LOG_LEVEL = import.meta.env.VITE_LOG_LEVEL ?? 'warn';

const logger = {
  debug: (...args: unknown[]) => {
    if (LOG_LEVEL === 'debug') console.debug('[AdminAPI]', ...args);
  },
  log: (...args: unknown[]) => {
    if (LOG_LEVEL === 'debug' || LOG_LEVEL === 'info') console.log('[AdminAPI]', ...args);
  },
  warn: (...args: unknown[]) => {
    if (LOG_LEVEL !== 'error') console.warn('[AdminAPI]', ...args);
  },
  error: (...args: unknown[]) => {
    console.error('[AdminAPI]', ...args);
  },
};

// ==================== 认证失败回调 ====================

// 认证失败回调，由 App 层注册以避免循环依赖
let authFailureCallback: (() => void) | null = null;

/**
 * 注册认证失败回调（由 App 层调用）
 */
export function setAuthFailureCallback(callback: () => void) {
  authFailureCallback = callback;
  // 同步到 tokenManager，合并两套回调机制 (3.9)
  tokenManager.setOnAuthFailure(callback);
}

/**
 * 执行认证失败处理：dispatch logout + navigate
 */
function handleAuthFailure() {
  if (authFailureCallback) {
    authFailureCallback();
  } else {
    // 回退方案
    localStorage.removeItem('adminUser');
    window.location.href = '/admin/login';
  }
}

// ==================== 类型定义 ====================

// 扩展Axios请求配置类型
interface CustomAxiosRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
  _retryCount?: number;
  _startTime?: number;
}

// 请求超时配置（毫秒）
const REQUEST_TIMEOUT = 15000; // 15秒

// 错误消息映射
const ERROR_MESSAGES: Record<number, string> = {
  400: '请求参数错误',
  401: '登录已过期，请重新登录',
  403: '权限不足，无法执行此操作',
  404: '请求的资源不存在',
  408: '请求超时，请检查网络连接',
  409: '数据冲突，请刷新后重试',
  422: '数据验证失败',
  429: '请求过于频繁，请稍后重试',
  500: '服务器内部错误，请稍后重试',
  502: '服务器暂时不可用',
  503: '服务暂时不可用，请稍后重试',
  504: '服务器响应超时',
};

// ==================== Axios 实例 ====================

const adminApi = axios.create({
  baseURL: '/api/v1',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
  timeout: REQUEST_TIMEOUT,
});

// ==================== 请求拦截器 (3.7 CSRF 防护) ====================

adminApi.interceptors.request.use(
  (config) => {
    const customConfig = config as CustomAxiosRequestConfig;
    customConfig._startTime = Date.now();

    // 检查网络状态
    if (!networkMonitor.isOnline()) {
      return Promise.reject(
        new ApiError({
          message: '网络已断开',
          userMessage: '网络已断开，请检查网络连接',
          errorCode: 'NETWORK_OFFLINE',
        })
      );
    }

    // 慢网络时添加提示头
    if (networkMonitor.isSlowNetwork()) {
      customConfig.headers['X-Network-Quality'] = 'slow';
    }

    // CSRF 防护：从 cookie 读取 XSRF-TOKEN 并设置请求头 (3.7)
    const xsrfToken = getCookie('XSRF-TOKEN');
    if (xsrfToken) {
      customConfig.headers['X-XSRF-TOKEN'] = xsrfToken;
    }

    return customConfig;
  },
  (error) => Promise.reject(error)
);

/**
 * 从 document.cookie 中读取指定名称的 cookie 值
 */
function getCookie(name: string): string | null {
  const match = document.cookie.match(new RegExp('(^| )' + name + '=([^;]+)'));
  return match ? decodeURIComponent(match[2]) : null;
}

// ==================== 响应拦截器 ====================

adminApi.interceptors.response.use(
  (response: AxiosResponse) => {
    const customConfig = response.config as CustomAxiosRequestConfig;
    if (customConfig._startTime) {
      const duration = Date.now() - customConfig._startTime;
      logger.debug(`请求完成: ${response.config.url} (${duration}ms)`);
    }

    // 自动解包 R<T> 格式的响应：{ statusCode, message, object, timestamp }
    // 将 object 字段提取到 response.data 中，使前端代码可以直接访问数据
    const data = response.data;
    if (data && typeof data === 'object' && 'object' in data && 'statusCode' in data) {
      // 这是 R<T> 格式的响应，解包 object 字段
      response.data = data.object;
      // 保留原始响应信息供需要时使用
      (response as any)._rawResponse = data;
      logger.debug('响应已解包:', response.config.url);
    }

    return response;
  },
  async (error: AxiosError) => {
    const originalRequest = error.config as CustomAxiosRequestConfig;

    // 处理网络断开错误
    if (!navigator.onLine || error.message === 'Network Error') {
      logger.error('网络连接失败');
      return Promise.reject(
        new ApiError({
          message: '网络连接已断开',
          status: undefined,
          userMessage: '网络连接已断开，请检查网络设置',
          errorCode: 'NETWORK_OFFLINE',
          originalError: error,
        })
      );
    }

    // 处理请求超时 (3.9: error.message?.includes 防止 undefined)
    if (error.code === 'ECONNABORTED' || error.message?.includes('timeout')) {
      logger.error('请求超时:', originalRequest?.url);
      return Promise.reject(
        new ApiError({
          message: '请求超时',
          status: 408,
          userMessage: '请求超时，网络可能较慢，请稍后重试',
          errorCode: 'REQUEST_TIMEOUT',
          originalError: error,
        })
      );
    }

    // 如果没有响应或没有原始请求，直接拒绝
    if (!error.response || !originalRequest) {
      return Promise.reject(
        new ApiError({
          message: '网络错误',
          userMessage: '网络错误，请检查网络连接',
          errorCode: 'NETWORK_ERROR',
          originalError: error,
        })
      );
    }

    const { status } = error.response;
    const errorMessage = ERROR_MESSAGES[status] || `请求失败 (${status})`;

    // ==================== 处理401（未授权）==================== (3.1)
    if (status === 401) {
      // 如果已经重试过一次仍返回401，说明刷新后的 Token 仍然无效，直接登出
      if (originalRequest._retry) {
        logger.error('刷新Token后重试仍返回401，触发登出');
        handleAuthFailure();
        return Promise.reject(
          new ApiError({
            message: '认证失败，重试后仍无法通过验证',
            status: 401,
            userMessage: '登录已过期，请重新登录',
            errorCode: 'AUTH_FAILED_AFTER_RETRY',
            originalError: error,
          })
        );
      }

      originalRequest._retry = true;

      // 排除认证端点：登录/注册/刷新/忘记密码等接口的401不是Token过期，不应触发刷新
      const requestUrl = originalRequest.url || '';
      const isAuthEndpoint =
        requestUrl.includes('/auth/login') ||
        requestUrl.includes('/auth/admin/login') ||
        requestUrl.includes('/auth/signup') ||
        requestUrl.includes('/auth/admin/signup') ||
        requestUrl.includes('/auth/refresh-token') ||
        requestUrl.includes('/auth/forgot') ||
        requestUrl.includes('/auth/verify-otp') ||
        requestUrl.includes('/auth/reset-password');

      if (isAuthEndpoint) {
        const userMessage = requestUrl.includes('/auth/admin/login')
          ? '用户名或密码错误'
          : '登录失败，请检查账号和密码';
        logger.error('认证端点返回401，不触发Token刷新:', requestUrl);
        return Promise.reject(
          new ApiError({
            message: '认证失败',
            status: 401,
            userMessage,
            errorCode: 'AUTH_ENDPOINT_401',
            originalError: error,
          })
        );
      }

      // 如果正在刷新，等待刷新完成
      if (tokenManager.isRefreshing()) {
        logger.log('Token正在刷新中，等待刷新完成');
        const success = await tokenManager.addPendingRequest();
        if (success) {
          logger.log('Token刷新成功，重试原始请求');
          return adminApi(originalRequest);
        }
        logger.error('Token刷新失败，取消请求');
        handleAuthFailure();
        return Promise.reject(
          new ApiError({
            message: 'Token刷新失败',
            status: 401,
            userMessage: '登录已过期，请重新登录',
            errorCode: 'TOKEN_REFRESH_FAILED',
            originalError: error,
          })
        );
      }

      // 开始刷新Token
      logger.log('收到401响应，开始刷新Token');
      const success = await tokenManager.refreshToken();

      if (success) {
        logger.log('Token刷新成功，重试原始请求');
        return adminApi(originalRequest);
      }

      logger.error('Token刷新失败，请求被拒绝');
      handleAuthFailure();
      return Promise.reject(
        new ApiError({
          message: 'Token刷新失败',
          status: 401,
          userMessage: '登录已过期，请重新登录',
          errorCode: 'AUTH_FAILED',
          originalError: error,
        })
      );
    }

    // ==================== 处理403（禁止访问）==================== (3.2)
    if (status === 403) {
      logger.warn('收到403响应，权限不足');

      // 检查是否是登录接口返回的403（非管理员账号）
      if (originalRequest.url === '/auth/admin/login') {
        return Promise.reject(
          new ApiError({
            message: '非管理员账号',
            status: 403,
            userMessage: '该账号不是管理员账号，无法登录管理后台',
            errorCode: 'NOT_ADMIN',
            originalError: error,
          })
        );
      }

      // 检查后端返回的特定错误码，判断是否需要刷新 Token
      // 仅当后端返回"令牌过期/无效"的特定提示时才尝试刷新
      const responseData = error.response.data as Record<string, unknown> | undefined;
      const backendMessage = (responseData?.message as string) || '';
      const isTokenIssue =
        backendMessage.includes('token') ||
        backendMessage.includes('Token') ||
        backendMessage.includes('过期') ||
        backendMessage.includes('expired');

      if (isTokenIssue) {
        logger.log('403疑似令牌问题，尝试刷新Token后重试');
        const refreshSuccess = await tokenManager.refreshToken();
        if (refreshSuccess) {
          logger.log('Token刷新成功，重试原始请求');
          return adminApi(originalRequest);
        }
        // 刷新失败则登出
        handleAuthFailure();
        return Promise.reject(
          new ApiError({
            message: 'Token刷新失败（403令牌问题）',
            status: 403,
            userMessage: '登录已过期，请重新登录',
            errorCode: 'TOKEN_EXPIRED_403',
            originalError: error,
          })
        );
      }

      // 纯权限不足，刷新 Token 也不会改变角色/权限，直接提示无权限
      return Promise.reject(
        new ApiError({
          message: '权限不足',
          status: 403,
          userMessage: '权限不足，无法执行此操作',
          errorCode: 'PERMISSION_DENIED',
          originalError: error,
        })
      );
    }

    // 处理500系列服务器错误
    if (status >= 500) {
      logger.error(`服务器错误 ${status}:`, originalRequest?.url);
      return Promise.reject(
        new ApiError({
          message: `服务器错误 ${status}`,
          status,
          userMessage: errorMessage,
          errorCode: 'SERVER_ERROR',
          originalError: error,
        })
      );
    }

    // 处理其他错误
    return Promise.reject(
      new ApiError({
        message: errorMessage,
        status,
        userMessage: errorMessage,
        errorCode: `HTTP_${status}`,
        originalError: error,
      })
    );
  }
);

// Re-export admin endpoints from aiApi for convenience
export {
  getUserAnalytics,
  getContentForReview,
  moderateContent,
  updateReviewStatus,
  batchModeratePending,
  getKeywordRules,
  getAllKeywordRules,
  createKeywordRule,
  updateKeywordRule,
  deleteKeywordRule,
} from './aiApi';

export type {
  UserAnalytics,
  ContentReviewItem,
  ContentReviewPage,
  ModerationResult,
  KeywordRule,
  BatchModerateResult,
} from './aiApi';

export default adminApi;
