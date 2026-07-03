import adminApi from './adminApi';

export interface SearchResult {
  type: 'user' | 'note' | 'label';
  id: number;
  title: string;
  subtitle?: string;
  description?: string;
  avatar?: string;
  // 3.9: Record<string, any> -> Record<string, unknown>
  metadata?: Record<string, unknown>;
}

export interface SearchResponse {
  users: SearchResult[];
  notes: SearchResult[];
  labels: SearchResult[];
}

// 全局搜索
export const globalSearch = (keyword: string, limit: number = 10) =>
  adminApi.get<SearchResponse>('/admin/search', { params: { keyword, limit } });

// 搜索用户
export const searchUsers = (keyword: string, limit: number = 10) =>
  adminApi.get<SearchResult[]>('/admin/search/users', { params: { keyword, limit } });

// 搜索笔记
export const searchNotes = (keyword: string, limit: number = 10) =>
  adminApi.get<SearchResult[]>('/admin/search/notes', { params: { keyword, limit } });

// 搜索标签
export const searchLabels = (keyword: string, limit: number = 10) =>
  adminApi.get<SearchResult[]>('/admin/search/labels', { params: { keyword, limit } });
