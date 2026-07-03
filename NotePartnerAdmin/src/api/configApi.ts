import adminApi from './adminApi';

// ==================== 类型定义 (3.8) ====================

export interface EmailConfig {
  smtpHost: string;
  smtpPort: number;
  senderEmail: string;
  senderPassword: string;
  useSsl: boolean;
  useTls: boolean;
}

export interface SystemInfo {
  version: string;
  uptime: string;
  databaseStatus: string;
  cacheStatus: string;
  onlineUsers: number;
  cpuUsage: number;
  memoryUsage: number;
  diskUsage: number;
  javaVersion: string;
  osInfo: string;
  serverTime: string;
}

export interface CacheStats {
  type: string;
  usedMemory: string;
  hitRate: number;
  keyCount: number;
  uptime: string;
}

export interface ConfigBackup {
  version: string;
  backupTime: string;
  configs: Record<string, string>;
}

// ==================== 系统配置 ====================

export const getConfigs = () =>
  adminApi.get<Record<string, string>>('/admin/config');

export const updateConfig = (key: string, value: string) =>
  adminApi.put<void>(`/admin/config/${key}`, { value });

export const batchUpdateConfigs = (configs: Record<string, string>) =>
  adminApi.put<void>('/admin/config/batch', configs);

// ==================== 配置备份与恢复 ====================

// 备份配置
export const backupConfigs = () =>
  adminApi.get('/admin/config/backup', { responseType: 'blob' });

// 恢复配置 (3.4: 移除手动 Content-Type，让 axios 为 FormData 自动设置含 boundary 的头)
export const restoreConfigs = (backupData: FormData) =>
  adminApi.post<ConfigBackup>('/admin/config/restore', backupData);

// 预览恢复配置（对比差异）(3.4: 同上)
export const previewRestore = (backupData: FormData) =>
  adminApi.post<ConfigBackup>('/admin/config/restore/preview', backupData);

// ==================== 系统信息 ====================

// 获取系统信息
export const getSystemInfo = () =>
  adminApi.get<SystemInfo>('/admin/system/info');

// 获取系统健康检查
export const getSystemHealth = () =>
  adminApi.get<{ status: string; details?: Record<string, unknown> }>('/admin/system/health');

// ==================== 邮件配置 ====================

// 获取邮件配置
export const getEmailConfig = () =>
  adminApi.get<EmailConfig>('/admin/email/config');

// 更新邮件配置
export const updateEmailConfig = (config: EmailConfig) =>
  adminApi.put<void>('/admin/email/config', config);

// 发送测试邮件
export const sendTestEmail = (to: string) =>
  adminApi.post<void>('/admin/email/test', { to });

// ==================== 缓存管理 ====================

// 获取缓存统计信息
export const getCacheStats = () =>
  adminApi.get<CacheStats>('/admin/cache/stats');

// 清理指定类型缓存
export const clearCache = (type: string) =>
  adminApi.delete<void>(`/admin/cache/${type}`);

// 清理全部缓存
export const clearAllCache = () =>
  adminApi.delete<void>('/admin/cache/all');
