/**
 * 跨标签页会话管理工具
 * 用于处理多标签页登录/退出同步
 */

type SessionEventType = 'login' | 'logout' | 'session_update' | 'session_conflict';

interface SessionEvent {
  type: SessionEventType;
  timestamp: number;
  tabId: string;
  data?: any;
}

type SessionEventListener = (event: SessionEvent) => void;

class CrossTabSessionManager {
  private tabId: string;
  private channel: BroadcastChannel | null = null;
  private listeners: Map<SessionEventType, Set<SessionEventListener>> = new Map();
  private readonly CHANNEL_NAME = 'note_partner_admin_session';
  private readonly STORAGE_KEY = 'admin_session_state';
  private lastActivity: number = Date.now();
  private activityCheckInterval: ReturnType<typeof setInterval> | null = null;

  private boundHandleBeforeUnload: (() => void) | null = null;

  constructor() {
    this.tabId = this.generateTabId();
    this.init();
  }

  private generateTabId(): string {
    return `tab_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
  }

  private init(): void {
    // 尝试使用BroadcastChannel（现代浏览器支持）
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        this.channel = new BroadcastChannel(this.CHANNEL_NAME);
        this.channel.onmessage = this.handleMessage.bind(this);
        if (import.meta.env.DEV) {
          console.log(`[CrossTabSession] 使用BroadcastChannel，标签页ID: ${this.tabId}`);
        }
      } catch (error) {
        if (import.meta.env.DEV) {
          console.warn('[CrossTabSession] BroadcastChannel不可用，降级到localStorage方案');
        }
        this.initLocalStorageFallback();
      }
    } else {
      if (import.meta.env.DEV) {
        console.log('[CrossTabSession] BroadcastChannel不可用，使用localStorage方案');
      }
      this.initLocalStorageFallback();
    }

    // 启动活动检查
    this.startActivityCheck();

    // 监听页面关闭事件
    this.boundHandleBeforeUnload = this.handleBeforeUnload.bind(this);
    window.addEventListener('beforeunload', this.boundHandleBeforeUnload);
  }

  private initLocalStorageFallback(): void {
    // 使用localStorage事件作为降级方案（handleStorageEvent 已是箭头函数，无需 bind）
    window.addEventListener('storage', this.handleStorageEvent);
  }

  private handleStorageEvent = (event: StorageEvent) => {
    if (event.key === this.STORAGE_KEY && event.newValue) {
      try {
        const sessionEvent: SessionEvent = JSON.parse(event.newValue);
        // 忽略自己发送的事件
        if (sessionEvent.tabId !== this.tabId) {
          this.dispatchEvent(sessionEvent);
        }
      } catch (error) {
        if (import.meta.env.DEV) {
          console.error('[CrossTabSession] 解析localStorage事件失败，清除损坏数据:', error);
        }
        localStorage.removeItem(this.STORAGE_KEY);
      }
    }
  };

  private handleMessage = (event: MessageEvent) => {
    const sessionEvent = event.data as SessionEvent;
    // 忽略自己发送的事件
    if (sessionEvent.tabId !== this.tabId) {
      this.dispatchEvent(sessionEvent);
    }
  };

  private dispatchEvent(event: SessionEvent): void {
    const listeners = this.listeners.get(event.type);
    if (listeners) {
      listeners.forEach(listener => {
        try {
          listener(event);
        } catch (error) {
          if (import.meta.env.DEV) {
            console.error('[CrossTabSession] 事件监听器执行失败:', error);
          }
        }
      });
    }
  }

  private startActivityCheck(): void {
    // 每30秒检查一次活动状态
    this.activityCheckInterval = setInterval(() => {
      this.updateActivity();
    }, 30000);
  }

  private updateActivity(): void {
    this.lastActivity = Date.now();
    // 更新localStorage中的活动时间
    try {
      const state = JSON.parse(localStorage.getItem(this.STORAGE_KEY) || '{}');
      state.lastActivity = this.lastActivity;
      state.tabId = this.tabId;
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      // 忽略localStorage错误
    }
  }

  private handleBeforeUnload(): void {
    // 页面关闭时通知其他标签页
    this.broadcastEvent({
      type: 'session_update',
      timestamp: Date.now(),
      data: { action: 'tab_closing' },
    });
  };

  /**
   * 广播事件到其他标签页
   */
  broadcastEvent(event: Omit<SessionEvent, 'tabId'>): void {
    const fullEvent: SessionEvent = {
      ...event,
      tabId: this.tabId,
    };

    if (this.channel) {
      try {
        this.channel.postMessage(fullEvent);
      } catch (error) {
        if (import.meta.env.DEV) {
          console.error('[CrossTabSession] BroadcastChannel发送失败:', error);
        }
        this.broadcastViaLocalStorage(fullEvent);
      }
    } else {
      this.broadcastViaLocalStorage(fullEvent);
    }
  }

  private broadcastViaLocalStorage(event: SessionEvent): void {
    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(event));
      // 立即清除，避免storage事件不触发
      setTimeout(() => {
        localStorage.removeItem(this.STORAGE_KEY);
      }, 100);
    } catch (error) {
      if (import.meta.env.DEV) {
        console.error('[CrossTabSession] localStorage发送失败:', error);
      }
    }
  }

  /**
   * 通知登录事件
   */
  notifyLogin(userData: any): void {
    this.broadcastEvent({
      type: 'login',
      timestamp: Date.now(),
      data: userData,
    });
    this.updateActivity();
  }

  /**
   * 通知登出事件
   */
  notifyLogout(): void {
    this.broadcastEvent({
      type: 'logout',
      timestamp: Date.now(),
    });
  }

  /**
   * 通知会话更新
   */
  notifySessionUpdate(data: any): void {
    this.broadcastEvent({
      type: 'session_update',
      timestamp: Date.now(),
      data,
    });
  }

  /**
   * 通知会话冲突
   */
  notifySessionConflict(data: any): void {
    this.broadcastEvent({
      type: 'session_conflict',
      timestamp: Date.now(),
      data,
    });
  }

  /**
   * 添加事件监听器
   */
  addEventListener(type: SessionEventType, listener: SessionEventListener): () => void {
    if (!this.listeners.has(type)) {
      this.listeners.set(type, new Set());
    }
    this.listeners.get(type)!.add(listener);

    return () => {
      this.removeEventListener(type, listener);
    };
  }

  /**
   * 移除事件监听器
   */
  removeEventListener(type: SessionEventType, listener: SessionEventListener): void {
    const listeners = this.listeners.get(type);
    if (listeners) {
      listeners.delete(listener);
    }
  }

  /**
   * 获取当前标签页ID
   */
  getTabId(): string {
    return this.tabId;
  }

  /**
   * 获取最后活动时间
   */
  getLastActivity(): number {
    return this.lastActivity;
  }

  /**
   * 检查是否为活跃标签页
   */
  isActiveTab(): boolean {
    try {
      const raw = localStorage.getItem(this.STORAGE_KEY);
      if (!raw) return true;
      const state = JSON.parse(raw);
      return state.tabId === this.tabId;
    } catch {
      localStorage.removeItem(this.STORAGE_KEY);
      return true;
    }
  }

  /**
   * 销毁管理器
   */
  destroy(): void {
    if (this.channel) {
      this.channel.close();
      this.channel = null;
    }

    if (this.activityCheckInterval) {
      clearInterval(this.activityCheckInterval);
      this.activityCheckInterval = null;
    }

    window.removeEventListener('storage', this.handleStorageEvent);
    if (this.boundHandleBeforeUnload) {
      window.removeEventListener('beforeunload', this.boundHandleBeforeUnload);
    }
    this.listeners.clear();
  }
}

// 导出单例
export const crossTabSession = new CrossTabSessionManager();
export default crossTabSession;