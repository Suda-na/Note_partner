import adminApi from './adminApi';

// ==================== 类型定义 (3.8) ====================

export interface AdminLabel {
  id: number;
  name: string;
  isImportant?: boolean;
  importance?: string;
  userId?: number;
  userName?: string;
  noteCount?: number;
}

export interface PaginatedLabels {
  content: AdminLabel[];
  totalElements: number;
  totalPages: number;
  size: number;
  number: number;
}

// 3.5: 通用批量请求类型
export interface BatchRequest<T> {
  ids: T[];
}

// 获取所有标签（不分页，用于合并对话框等场景）
export const getLabels = () =>
  adminApi.get<AdminLabel[]>('/admin/labels');

// 获取标签列表（服务端分页）
export const getPagedLabels = (params: {
  page?: number;
  size?: number;
  keyword?: string;
  isImportant?: boolean;
}) => adminApi.get<PaginatedLabels>('/admin/labels/paged', { params });

// 创建标签
export const createLabel = (data: {
  name: string;
  isImportant?: boolean;
  importance?: string;
  userId?: number;
}) => adminApi.post<AdminLabel>('/admin/labels', data);

// 更新标签
export const updateLabel = (id: number, data: {
  name?: string;
  isImportant?: boolean;
  importance?: string;
}) => adminApi.put<AdminLabel>(`/admin/labels/${id}`, data);

// 删除标签
export const deleteLabel = (id: number) =>
  adminApi.delete<void>(`/admin/labels/${id}`);

// 3.5: 统一使用 { ids: [...] } 格式
export const batchDeleteLabels = (ids: number[]) =>
  adminApi.delete<void>('/admin/labels/batch', { data: { ids } satisfies BatchRequest<number> });

// 合并标签
export const mergeLabels = (data: {
  labelIds: number[];
  primaryLabelId: number;
}) => adminApi.post<void>('/admin/labels/merge', data);

// 获取标签使用统计
export interface LabelStatisticsResponse {
  topLabels: Array<{ id: number; name: string; noteCount: number; isImportant?: boolean }>;
  distribution: { important: number; normal: number };
  totalLabels: number;
  totalNotes: number;
  recentLabels: Array<{ id: number; name: string; createdAt?: string; isImportant?: boolean; noteCount?: number }>;
}

export const getLabelStatistics = () =>
  adminApi.get<LabelStatisticsResponse>('/admin/labels/statistics');
