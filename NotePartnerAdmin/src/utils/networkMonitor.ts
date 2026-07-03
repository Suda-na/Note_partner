/**
 * 网络状态监控工具
 * 用于检测网络连接状态、延迟和质量
 */

const API_PREFIX = '/api/v1';
const HEALTH_ENDPOINT = `${API_PREFIX}/health`;

export interface NetworkStatus {
  isOnline: boolean;
  latency: number | null;
  quality: 'good' | 'slow' | 'offline';
  lastCheck: Date;
}

type NetworkStatusListener = (status: NetworkStatus) => void;

// SSR 守卫：安全获取初始在线状态
const getInitialOnlineStatus = (): boolean => {
  if (typeof navigator !== 'undefined') {
    return navigator.onLine;
  }
  return true; // SSR 默认在线
};

class NetworkMonitor {
  private status: NetworkStatus = {
    isOnline: getInitialOnlineStatus(),
    latency: null,
    quality: getInitialOnlineStatus() ? 'good' : 'offline',
    lastCheck: new Date(),
  };

  private listeners: Set<NetworkStatusListener> = new Set();
  private latencyCheckInterval: ReturnType<typeof setInterval> | null = null;
  private readonly LATENCY_CHECK_INTERVAL = 30000; // 30秒检查一次
  private readonly SLOW_THRESHOLD = 2000; // 2秒以上认为慢网络
  private readonly TIMEOUT_THRESHOLD = 5000; // 5秒以上认为超时

  constructor() {
    this.init();
  }

  private init(): void {
    // 监听浏览器在线/离线事件
    // 修复 BUG-AD-01：'overline' 是拼写错误，正确事件名为 'offline'
    window.addEventListener('online', this.handleOnline);
    window.addEventListener('offline', this.handleOffline);

    // 启动延迟检测
    this.startLatencyCheck();
  }

  private handleOnline = (): void => {
    this.updateStatus({
      isOnline: true,
      quality: 'good',
      lastCheck: new Date(),
    });
    this.startLatencyCheck();
  };

  private handleOffline = (): void => {
    this.updateStatus({
      isOnline: false,
      latency: null,
      quality: 'offline',
      lastCheck: new Date(),
    });
    this.stopLatencyCheck();
  };

  private updateStatus(partial: Partial<NetworkStatus>): void {
    this.status = { ...this.status, ...partial };
    this.notifyListeners();
  }

  private notifyListeners(): void {
    this.listeners.forEach(listener => listener(this.status));
  }

  private startLatencyCheck(): void {
    this.stopLatencyCheck();
    this.latencyCheckInterval = setInterval(() => {
      this.checkLatency();
    }, this.LATENCY_CHECK_INTERVAL);
    // 立即检查一次
    this.checkLatency();
  }

  private stopLatencyCheck(): void {
    if (this.latencyCheckInterval) {
      clearInterval(this.latencyCheckInterval);
      this.latencyCheckInterval = null;
    }
  }

  private async checkLatency(): Promise<void> {
    if (!navigator.onLine) {
      this.updateStatus({
        isOnline: false,
        latency: null,
        quality: 'offline',
        lastCheck: new Date(),
      });
      return;
    }

    try {
      const startTime = performance.now();
      // 使用一个轻量级请求检测延迟
      await fetch(HEALTH_ENDPOINT, {
        method: 'HEAD',
        cache: 'no-cache',
        signal: AbortSignal.timeout(this.TIMEOUT_THRESHOLD),
      });
      const latency = performance.now() - startTime;

      let quality: NetworkStatus['quality'] = 'good';
      if (latency > this.SLOW_THRESHOLD) {
        quality = 'slow';
      }

      this.updateStatus({
        isOnline: true,
        latency: Math.round(latency),
        quality,
        lastCheck: new Date(),
      });
    } catch (error) {
      // 请求失败可能是网络问题或服务器问题
      this.updateStatus({
        latency: null,
        quality: navigator.onLine ? 'slow' : 'offline',
        lastCheck: new Date(),
      });
    }
  }

  /**
   * 获取当前网络状态
   */
  getStatus(): NetworkStatus {
    return { ...this.status };
  }

  /**
   * 检查是否在线
   */
  isOnline(): boolean {
    return this.status.isOnline;
  }

  /**
   * 检查是否为慢网络
   */
  isSlowNetwork(): boolean {
    return this.status.quality === 'slow';
  }

  /**
   * 添加状态变化监听器
   */
  subscribe(listener: NetworkStatusListener): () => void {
    this.listeners.add(listener);
    // 立即通知当前状态
    listener(this.status);
    return () => {
      this.listeners.delete(listener);
    };
  }

  /**
   * 手动测试网络延迟
   */
  async testLatency(): Promise<number | null> {
    if (!navigator.onLine) {
      return null;
    }

    try {
      const startTime = performance.now();
      await fetch(HEALTH_ENDPOINT, {
        method: 'HEAD',
        cache: 'no-cache',
        signal: AbortSignal.timeout(this.TIMEOUT_THRESHOLD),
      });
      return Math.round(performance.now() - startTime);
    } catch {
      return null;
    }
  }

  /**
   * 获取网络质量描述
   */
  getQualityDescription(): string {
    switch (this.status.quality) {
      case 'good':
        return '网络良好';
      case 'slow':
        return '网络较慢';
      case 'offline':
        return '网络已断开';
      default:
        return '未知状态';
    }
  }

  /**
   * 销毁监控器
   */
  destroy(): void {
    this.stopLatencyCheck();
    window.removeEventListener('online', this.handleOnline);
    window.removeEventListener('offline', this.handleOffline);
    this.listeners.clear();
  }
}

// 导出单例
export const networkMonitor = new NetworkMonitor();
export default networkMonitor;