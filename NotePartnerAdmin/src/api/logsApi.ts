import adminApi from './adminApi';

// ==================== 类型定义 (3.8) ====================

export interface AdminLog {
  id: number;
  operation: string;
  adminName: string;
  adminEmail?: string;
  targetType?: string;
  targetId?: number;
  detail?: string;
  details?: string;
  ipAddress?: string;
  createdAt?: string;
}

export interface PaginatedLogs {
  content: AdminLog[];
  totalElements: number;
  totalPages: number;
  size: number;
  number: number;
}

export interface LogStats {
  totalLogs: number;
  deleteCount: number;
  updateCount: number;
  createCount: number;
  otherCount: number;
  todayLogs?: number;
  weekLogs?: number;
  operationCounts?: Record<string, number>;
}

export interface LogQueryParams {
  page?: number;
  size?: number;
  operation?: string;
  startDate?: string;
  endDate?: string;
  keyword?: string;
  adminName?: string;
  ipAddress?: string;
  targetType?: string;
  signal?: AbortSignal;
}

export interface LogExportParams {
  operation?: string;
  startDate?: string;
  endDate?: string;
  keyword?: string;
  adminName?: string;
  ipAddress?: string;
  targetType?: string;
}

export const getLogs = ({ signal, ...params }: LogQueryParams) =>
  adminApi.get<PaginatedLogs>('/admin/logs', { params, signal });

export const exportLogs = (params: LogExportParams) =>
  adminApi.get('/admin/logs/export', { params });

export const getLogCount = (params: LogExportParams) =>
  adminApi.get<{ count: number }>('/admin/logs/count', { params });

export const getLogStats = () =>
  adminApi.get<LogStats>('/admin/logs/stats');
