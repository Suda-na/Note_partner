// ErrorCode import removed - not used in this file

export interface ErrorLogEntry {
  id: string;
  timestamp: number;
  type: 'api' | 'component' | 'network' | 'unknown';
  severity: 'low' | 'medium' | 'high' | 'critical';
  message: string;
  code?: string;
  stack?: string;
  componentStack?: string;
  url?: string;
  userId?: string;
  metadata?: Record<string, unknown>;
}

class ErrorLogger {
  private logs: ErrorLogEntry[] = [];
  private maxLogs: number = 100;
  private listeners: Set<(logs: ErrorLogEntry[]) => void> = new Set();

  constructor() {
    this.loadFromStorage();
  }

  private generateId(): string {
    return `error-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  private loadFromStorage(): void {
    try {
      const stored = localStorage.getItem('errorLogs');
      if (stored) {
        this.logs = JSON.parse(stored);
      }
    } catch {
      // 忽略解析错误
    }
  }

  private saveToStorage(): void {
    try {
      localStorage.setItem('errorLogs', JSON.stringify(this.logs.slice(-this.maxLogs)));
    } catch {
      // 忽略存储错误
    }
  }

  private notifyListeners(): void {
    this.listeners.forEach((listener) => listener(this.logs));
  }

  subscribe(listener: (logs: ErrorLogEntry[]) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  log(
    type: ErrorLogEntry['type'],
    severity: ErrorLogEntry['severity'],
    message: string,
    metadata?: Record<string, unknown>
  ): string {
    const entry: ErrorLogEntry = {
      id: this.generateId(),
      timestamp: Date.now(),
      type,
      severity,
      message,
      ...metadata,
    };

    this.logs.push(entry);
    this.saveToStorage();
    this.notifyListeners();

    // 在开发环境下输出到控制台
    if (process.env.NODE_ENV === 'development') {
      console.error(`[ErrorLogger] ${severity.toUpperCase()}: ${message}`, entry);
    }

    return entry.id;
  }

  logApiError(
    error: unknown,
    endpoint?: string,
    statusCode?: number
  ): string {
    let message = 'API请求失败';
    let code: string | undefined;
    let severity: ErrorLogEntry['severity'] = 'medium';

    if (error instanceof Error) {
      message = error.message;
    } else if (typeof error === 'object' && error !== null) {
      const err = error as Record<string, unknown>;
      if ('message' in err && typeof err.message === 'string') {
        message = err.message;
      }
      if ('data' in err && err.data && typeof err.data === 'object') {
        const data = err.data as Record<string, unknown>;
        if ('errorCode' in data && typeof data.errorCode === 'string') {
          code = data.errorCode;
        }
        if ('message' in data && typeof data.message === 'string') {
          message = data.message;
        }
      }
    }

    // 根据状态码调整严重程度
    if (statusCode) {
      if (statusCode >= 500) {
        severity = 'high';
      } else if (statusCode === 401 || statusCode === 403) {
        severity = 'medium';
      } else if (statusCode >= 400) {
        severity = 'low';
      }
    }

    return this.log('api', severity, message, {
      code,
      url: endpoint,
      statusCode,
      originalError: error,
    });
  }

  logComponentError(
    error: Error,
    componentStack?: string
  ): string {
    return this.log('component', 'critical', error.message, {
      stack: error.stack,
      componentStack,
    });
  }

  logNetworkError(message: string, url?: string): string {
    return this.log('network', 'high', message, { url });
  }

  getLogs(): ErrorLogEntry[] {
    return [...this.logs];
  }

  getLogsByType(type: ErrorLogEntry['type']): ErrorLogEntry[] {
    return this.logs.filter((log) => log.type === type);
  }

  getLogsBySeverity(severity: ErrorLogEntry['severity']): ErrorLogEntry[] {
    return this.logs.filter((log) => log.severity === severity);
  }

  clearLogs(): void {
    this.logs = [];
    this.saveToStorage();
    this.notifyListeners();
  }

  exportLogs(): string {
    return JSON.stringify(this.logs, null, 2);
  }

  // 获取错误统计
  getStats(): {
    total: number;
    byType: Record<string, number>;
    bySeverity: Record<string, number>;
    last24Hours: number;
  } {
    const now = Date.now();
    const last24Hours = now - 24 * 60 * 60 * 1000;

    const byType: Record<string, number> = {};
    const bySeverity: Record<string, number> = {};
    let recentCount = 0;

    this.logs.forEach((log) => {
      byType[log.type] = (byType[log.type] || 0) + 1;
      bySeverity[log.severity] = (bySeverity[log.severity] || 0) + 1;
      if (log.timestamp > last24Hours) {
        recentCount++;
      }
    });

    return {
      total: this.logs.length,
      byType,
      bySeverity,
      last24Hours: recentCount,
    };
  }
}

// 单例实例
export const errorLogger = new ErrorLogger();

// 便捷方法
export const logApiError = errorLogger.logApiError.bind(errorLogger);
export const logComponentError = errorLogger.logComponentError.bind(errorLogger);
export const logNetworkError = errorLogger.logNetworkError.bind(errorLogger);

export default errorLogger;