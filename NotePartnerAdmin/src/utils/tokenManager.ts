// Token管理器配置
const TOKEN_CONFIG = {
  // Access Token过期前多久开始刷新（毫秒）
  REFRESH_BEFORE_EXPIRY: 5 * 60 * 1000, // 5分钟
  // 刷新Token的API端点（与adminApi的baseURL保持一致）
  REFRESH_ENDPOINT: '/auth/refresh-token',
  // 最大重试次数
  MAX_RETRY_COUNT: 3,
  // 重试延迟（毫秒）
  RETRY_DELAY: 1000,
  // 刷新请求超时（毫秒）
  REFRESH_TIMEOUT: 10000, // 10秒
};

// Token刷新状态
interface TokenRefreshState {
  isRefreshing: boolean;
  refreshPromise: Promise<boolean> | null;
  retryCount: number;
  lastRefreshTime: number;
}

// 初始状态
const refreshState: TokenRefreshState = {
  isRefreshing: false,
  refreshPromise: null,
  retryCount: 0,
  lastRefreshTime: 0,
};

// 等待刷新完成的请求队列
let pendingRequests: Array<{
  resolve: (value: boolean) => void;
  reject: (reason?: Error) => void;
}> = [];

// 简易日志：仅开发环境输出
const log = {
  error: (...args: unknown[]) => {
    if (import.meta.env.DEV) {
      console.error('[TokenManager]', ...args);
    }
  },
  warn: (...args: unknown[]) => {
    if (import.meta.env.DEV) {
      console.warn('[TokenManager]', ...args);
    }
  },
};

/**
 * Token管理器类
 * 负责Token的自动刷新、队列管理和状态维护
 */
class TokenManager {
  private refreshTimer: ReturnType<typeof setTimeout> | null = null;
  private onAuthFailure: (() => void) | null = null;

  /**
   * 注册认证失败回调（由外部调用方设置，避免循环依赖）
   */
  setOnAuthFailure(callback: () => void): void {
    this.onAuthFailure = callback;
  }

  /**
   * 启动Token自动刷新定时器
   * @param expiresIn Token过期时间（秒）
   */
  startAutoRefresh(expiresIn: number): void {
    this.stopAutoRefresh();

    // 计算刷新时间：过期前5分钟
    const refreshTime = Math.max(0, (expiresIn * 1000) - TOKEN_CONFIG.REFRESH_BEFORE_EXPIRY);

    this.refreshTimer = setTimeout(() => {
      this.refreshToken();
    }, refreshTime);
  }

  /**
   * 停止Token自动刷新定时器
   */
  stopAutoRefresh(): void {
    if (this.refreshTimer) {
      clearTimeout(this.refreshTimer);
      this.refreshTimer = null;
    }
  }

  /**
   * 刷新Token
   * @returns Promise<boolean> 是否刷新成功
   */
  async refreshToken(): Promise<boolean> {
    // 如果正在刷新，等待当前刷新完成
    if (refreshState.isRefreshing && refreshState.refreshPromise) {
      return refreshState.refreshPromise;
    }

    // 检查重试次数
    if (refreshState.retryCount >= TOKEN_CONFIG.MAX_RETRY_COUNT) {
      log.error('Token刷新失败，已达到最大重试次数');
      this.handleRefreshFailure();
      return false;
    }

    // 开始刷新
    refreshState.isRefreshing = true;
    refreshState.refreshPromise = this.doRefresh();

    try {
      const result = await refreshState.refreshPromise;
      return result;
    } finally {
      refreshState.isRefreshing = false;
      refreshState.refreshPromise = null;
    }
  }

  /**
   * 执行Token刷新
   */
  private async doRefresh(): Promise<boolean> {
    try {
      // 使用动态import避免循环依赖
      const { default: adminApi } = await import('../api/adminApi');
      
      const response = await adminApi.post(
        TOKEN_CONFIG.REFRESH_ENDPOINT,
        {},
        { 
          withCredentials: true,
          timeout: TOKEN_CONFIG.REFRESH_TIMEOUT
        }
      );

      if (response.status >= 200 && response.status < 300) {
        refreshState.retryCount = 0;
        refreshState.lastRefreshTime = Date.now();

        // 如果响应中包含过期时间，启动新的自动刷新
        // adminApi 解包 R<T> 后，expiresIn 保留在 _rawResponse 中
        const rawResponse = (response as any)._rawResponse;
        const expiresIn = rawResponse?.expiresIn ?? response.data?.expiresIn;
        if (expiresIn) {
          this.startAutoRefresh(expiresIn);
        }

        // 通知等待的请求
        this.resolvePendingRequests(true);
        return true;
      }

      log.error('Token刷新失败，响应状态:', response.status);
      this.handleRefreshFailure();
      return false;
    } catch (error) {
      log.error('Token刷新异常:', error);
      refreshState.retryCount++;

      // 延迟后重试
      if (refreshState.retryCount < TOKEN_CONFIG.MAX_RETRY_COUNT) {
        await new Promise(resolve => setTimeout(resolve, TOKEN_CONFIG.RETRY_DELAY));
        return this.doRefresh();
      }

      this.handleRefreshFailure();
      return false;
    }
  }

  /**
   * 处理刷新失败
   */
  private handleRefreshFailure(): void {
    log.error('Token刷新最终失败，清除认证状态');
    refreshState.retryCount = 0;
    this.stopAutoRefresh();

    // 通知等待的请求失败
    const error = new Error('Token刷新失败');
    this.rejectPendingRequests(error);

    // 清除本地存储
    localStorage.removeItem('adminUser');

    // 通过回调通知外部处理登出逻辑（Redux dispatch + navigate）
    if (this.onAuthFailure) {
      this.onAuthFailure();
    } else {
      // 回退方案：直接跳转（仅在没有注册回调时使用）
      window.location.href = '/admin/login';
    }
  }

  /**
   * 将请求加入等待队列
   */
  addPendingRequest(): Promise<boolean> {
    return new Promise((resolve, reject) => {
      pendingRequests.push({ resolve, reject });
    });
  }

  /**
   * 通知所有等待的请求（成功或失败）
   */
  private resolvePendingRequests(success: boolean): void {
    pendingRequests.forEach(({ resolve }) => resolve(success));
    pendingRequests = [];
  }

  /**
   * 拒绝所有等待的请求（刷新失败时调用）
   */
  private rejectPendingRequests(error: Error): void {
    pendingRequests.forEach(({ reject }) => reject(error));
    pendingRequests = [];
  }

  /**
   * 获取当前刷新状态
   */
  getRefreshState(): Readonly<TokenRefreshState> {
    return { ...refreshState };
  }

  /**
   * 检查是否正在刷新
   */
  isRefreshing(): boolean {
    return refreshState.isRefreshing;
  }

  /**
   * 重置刷新状态
   */
  resetRefreshState(): void {
    refreshState.isRefreshing = false;
    refreshState.refreshPromise = null;
    refreshState.retryCount = 0;
    refreshState.lastRefreshTime = 0;
  }
}

// 导出单例
export const tokenManager = new TokenManager();
export default tokenManager;
