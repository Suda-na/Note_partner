import adminApi from './adminApi';

// ==================== 类型定义 (3.8) ====================

export interface DashboardStats {
  totalUsers: number;
  activeUsers: number;
  inactiveUsers: number;
  totalNotes: number;
  totalLabels: number;
  todayNewUsers: number;
  todayNewNotes: number;
  todayLoginCount: number;
  todayUniqueLoginUsers: number;
  recentUsers: Array<{ id: number; fullName: string; email: string; role: string; profilePicture?: string; createdAt: string }>;
  recentNotes: Array<{ id: number; title: string; createdBy: string; createdAt: string }>;
}

export interface TrendData {
  date: string;
  newUsers: number;
  newNotes: number;
}

export const getDashboardStats = (config?: { signal?: AbortSignal }) =>
  adminApi.get<DashboardStats>('/admin/dashboard', config);

export const getDashboardTrend = (days: number = 7) =>
  adminApi.get<TrendData[]>('/admin/dashboard/trend', { params: { days } });

export interface TopNote {
  id: number;
  title: string;
  createdBy: string;
  createdAt: string;
}

export const getTopNotes = () =>
  adminApi.get<TopNote[]>('/admin/dashboard/top-notes');
