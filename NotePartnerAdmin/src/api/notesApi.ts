import adminApi from './adminApi';

// ==================== 类型定义 ====================

export interface AdminNote {
  id: number;
  title: string;
  content?: string;
  contentPreview?: string;
  createdBy?: string;
  createdById?: number;
  labelNames?: string[];
  collaborators?: { id: number; name: string }[];
  collaboratorCount?: number;
  labelCount?: number;
  images?: string[];
  listItems?: { id: number; content: string; isDone: boolean; orderIndex: number }[];
  isTrashed?: boolean;
  trashedAt?: string;
  isArchived?: boolean;
  archivedAt?: string;
  updatedAt?: string;
  createdAt?: string;
  folderId?: number;
  folderName?: string;
  folderPath?: string;
}

export interface PaginatedResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  size: number;
  number: number;
}

// 3.5: 通用批量请求类型
export interface BatchRequest<T> {
  ids: T[];
}

// ========== 所有笔记（包括归档和回收站）==========

export const getAllNotes = (params: {
  page?: number;
  size?: number;
  keyword?: string;
  createdBy?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  labelId?: number;
  folderId?: number;
}) => adminApi.get<PaginatedResponse<AdminNote>>('/admin/notes/all', { params });

// ========== 活跃笔记（非回收站、非归档）==========

export const getNotes = (params: {
  page?: number;
  size?: number;
  keyword?: string;
  createdBy?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  labelId?: number;
  folderId?: number;
}) => adminApi.get<PaginatedResponse<AdminNote>>('/admin/notes', { params });

export const getNoteById = (id: number) =>
  adminApi.get<AdminNote>(`/admin/notes/${id}`);

export const getNoteDetail = (id: number) =>
  adminApi.get<AdminNote>(`/admin/notes/${id}/detail`);

export const deleteNote = (id: number) =>
  adminApi.delete<void>(`/admin/notes/${id}`);

// 3.5: 统一使用 { ids: [...] } 格式
export const batchDeleteNotes = (noteIds: number[]) =>
  adminApi.delete<void>('/admin/notes/batch', { data: { ids: noteIds } satisfies BatchRequest<number> });

// ========== 回收站 ==========

export const getTrashedNotes = (params: {
  page?: number;
  size?: number;
  keyword?: string;
  createdBy?: number;
  labelId?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  folderId?: number;
}) => adminApi.get<PaginatedResponse<AdminNote>>('/admin/notes/trash', { params });

export const trashNote = (id: number) =>
  adminApi.put<void>(`/admin/notes/${id}/trash`);

export const restoreNote = (id: number) =>
  adminApi.put<void>(`/admin/notes/${id}/restore`);

// 3.5: 统一使用 { ids: [...] } 格式
export const batchRestoreNotes = (noteIds: number[]) =>
  adminApi.put<void>('/admin/notes/restore/batch', { ids: noteIds } satisfies BatchRequest<number>);

// 3.5: 统一使用 { ids: [...] } 格式
export const batchTrashNotes = (noteIds: number[]) =>
  adminApi.put<void>('/admin/notes/trash/batch', { ids: noteIds } satisfies BatchRequest<number>);

export const permanentDeleteNote = (id: number) =>
  adminApi.delete<void>(`/admin/notes/${id}/permanent`);

// 3.5: 统一使用 { ids: [...] } 格式
export const batchPermanentDeleteNotes = (noteIds: number[]) =>
  adminApi.delete<void>('/admin/notes/batch/permanent', { data: { ids: noteIds } satisfies BatchRequest<number> });

export const emptyTrash = () =>
  adminApi.delete<void>('/admin/notes/trash/empty');

// ========== 归档 ==========

export const getArchivedNotes = (params: {
  page?: number;
  size?: number;
  keyword?: string;
  createdBy?: number;
  labelId?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  folderId?: number;
}) => adminApi.get<PaginatedResponse<AdminNote>>('/admin/notes/archived', { params });

export const archiveNote = (id: number) =>
  adminApi.put<void>(`/admin/notes/${id}/archive`);

export const unarchiveNote = (id: number) =>
  adminApi.put<void>(`/admin/notes/${id}/unarchive`);

// 3.5: 统一使用 { ids: [...] } 格式
export const batchUnarchiveNotes = (noteIds: number[]) =>
  adminApi.put<void>('/admin/notes/unarchive/batch', { ids: noteIds } satisfies BatchRequest<number>);
