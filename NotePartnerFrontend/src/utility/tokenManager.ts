import axios from "axios";
import { BASE_URL_V1, AUTH_URL, REFRESH_TOKEN_URL } from "api/serviceUtils";
import errorLogger from "utility/errorLogger";

// Token 刷新状态
interface TokenRefreshState {
  isRefreshing: boolean;
  refreshPromise: Promise<boolean> | null;
  retryCount: number;
}

const TOKEN_CONFIG = {
  MAX_RETRY_COUNT: 3,
  RETRY_DELAY: 1000,
  REFRESH_ENDPOINT: BASE_URL_V1 + AUTH_URL + REFRESH_TOKEN_URL,
};

const refreshState: TokenRefreshState = {
  isRefreshing: false,
  refreshPromise: null,
  retryCount: 0,
};

// 等待刷新完成的请求队列
let pendingRequests: Array<{
  resolve: (value: boolean) => void;
  reject: (reason?: Error) => void;
}> = [];

class TokenManager {
  // 刷新失败处理回调（默认整页跳转登录页，可由应用层注册为 SPA 导航 + 状态清理）
  private refreshFailureHandler: () => void = () => {
    window.location.href = "/login";
  };

  /**
   * 注册刷新失败处理器
   * 由应用层注入 SPA 导航与 RTK Query 缓存清理逻辑，避免 tokenManager 直接依赖 store 产生循环依赖。
   */
  setRefreshFailureHandler(handler: () => void): void {
    this.refreshFailureHandler = handler;
  }

  /**
   * 刷新 Token
   * @returns Promise<boolean> 是否刷新成功
   */
  async refreshToken(): Promise<boolean> {
    // 如果正在刷新，等待当前刷新完成
    if (refreshState.isRefreshing && refreshState.refreshPromise) {
      return refreshState.refreshPromise;
    }

    // 检查重试次数
    if (refreshState.retryCount >= TOKEN_CONFIG.MAX_RETRY_COUNT) {
      errorLogger.log('api', 'critical', 'Token 刷新失败，已达到最大重试次数');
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
   * 执行 Token 刷新（调用后端 /auth/refresh-token）
   * 后端使用 HttpOnly Cookie，无需手动传递 token
   */
  private async doRefresh(): Promise<boolean> {
    try {
      const response = await axios.post(
        TOKEN_CONFIG.REFRESH_ENDPOINT,
        {},
        { withCredentials: true }
      );

      if (response.status === 200) {
        refreshState.retryCount = 0;

        // 通知等待的请求
        this.resolvePendingRequests(true);
        return true;
      }

      errorLogger.log('api', 'high', `Token 刷新失败，响应状态: ${response.status}`);
      this.handleRefreshFailure();
      return false;
    } catch (error) {
      errorLogger.logApiError(error, TOKEN_CONFIG.REFRESH_ENDPOINT);
      refreshState.retryCount++;

      // 延迟后重试
      if (refreshState.retryCount < TOKEN_CONFIG.MAX_RETRY_COUNT) {
        await new Promise((resolve) =>
          setTimeout(resolve, TOKEN_CONFIG.RETRY_DELAY)
        );
        return this.doRefresh();
      }

      this.handleRefreshFailure();
      return false;
    }
  }

  /**
   * 处理刷新失败：清除认证状态并跳转登录页
   */
  private handleRefreshFailure(): void {
    errorLogger.log('api', 'critical', 'Token 刷新最终失败，清除认证状态');
    refreshState.retryCount = 0;

    // 通知等待的请求失败（reject 使调用方可通过 try/catch 捕获失败）
    this.rejectPendingRequests(new Error("Token refresh failed"));

    // 清除 localStorage 中持久化的认证状态（与管理端一致）
    localStorage.removeItem("npUser");

    // 触发刷新失败处理（默认整页跳转；应用层可注册 SPA 导航 + resetApiState）
    this.refreshFailureHandler();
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
   * 通知所有等待的请求成功
   */
  private resolvePendingRequests(success: boolean): void {
    pendingRequests.forEach(({ resolve }) => resolve(success));
    pendingRequests = [];
  }

  /**
   * 通知所有等待的请求失败（reject，使调用方可通过 try/catch 捕获）
   */
  private rejectPendingRequests(error: Error): void {
    pendingRequests.forEach(({ reject }) => reject(error));
    pendingRequests = [];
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
    refreshState.retryCount = 0;
    refreshState.isRefreshing = false;
    refreshState.refreshPromise = null;
  }
}

// 导出单例
export const tokenManager = new TokenManager();
export default tokenManager;
