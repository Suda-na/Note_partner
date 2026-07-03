import adminApi from './adminApi';

// ==================== 类型定义 (3.8) ====================

export interface AdminUser {
  id: number;
  username: string;
  email?: string;
  role: string;
  status: string;
  avatar?: string;
  fullName?: string;
  phone?: string;
  profilePicture?: string;
  createdAt?: string;
  updatedAt?: string;
  noteCount?: number;
  labelCount?: number;
}

export interface PaginatedUsers {
  content: AdminUser[];
  totalElements: number;
  totalPages: number;
  size: number;
  number: number;
}

export interface UserStats {
  totalUsers: number;
  activeUsers: number;
  pendingUsers: number;
  bannedUsers: number;
}

// 3.5: 通用批量请求类型
export interface BatchRequest<T> {
  ids: T[];
}

export const getUsers = (params: {
  page?: number;
  size?: number;
  keyword?: string;
  status?: string;
  role?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}) => adminApi.get<PaginatedUsers>('/admin/users', { params });

export const getUserStats = () =>
  adminApi.get<UserStats>('/admin/users/stats');

export const getUserById = (id: number) =>
  adminApi.get<AdminUser>(`/admin/users/${id}`);

export const updateUserInfo = (id: number, data: { fullName?: string; email?: string }) =>
  adminApi.put<AdminUser>(`/admin/users/${id}`, data);

export const updateUserRole = (id: number, role: string) =>
  adminApi.put<void>(`/admin/users/${id}/role`, { role });

export const updateUserStatus = (id: number, status: string) =>
  adminApi.put<void>(`/admin/users/${id}/status`, { status });

export const deleteUser = (id: number) =>
  adminApi.delete<void>(`/admin/users/${id}`);

/**
 * 获取所有用户数据（用于导出，不分页）
 *
 * 3.6 修复：当用户数量超大时，分页获取可能导致数据截断。
 * 对于小规模数据集（< 10000），此方法仍然可用。
 * 后续应迁移到后端导出接口 GET /admin/users/export。
 */
export const getAllUsers = async (params?: {
  keyword?: string;
  status?: string;
  role?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}): Promise<AdminUser[]> => {
  const allUsers: AdminUser[] = [];
  let page = 0;
  const pageSize = 1000;
  let hasMore = true;

  while (hasMore) {
    const response = await adminApi.get<PaginatedUsers>('/admin/users', {
      params: { ...params, page, size: pageSize },
    });

    const data = response.data;
    allUsers.push(...data.content);

    if (data.content.length < pageSize || page >= data.totalPages - 1) {
      hasMore = false;
    } else {
      page++;
    }
  }

  return allUsers;
};

// 3.5: 统一使用 { ids: [...] } 格式
export const batchUpdateUserStatus = (userIds: number[], status: string) =>
  adminApi.put<void>('/admin/users/batch/status', { ids: userIds, status });

// 3.5: 统一使用 { ids: [...] } 格式
export const batchDeleteUsers = (userIds: number[]) =>
  adminApi.delete<void>('/admin/users/batch', { data: { ids: userIds } satisfies BatchRequest<number> });

/**
 * 重置用户密码
 */
export const resetUserPassword = (userId: number, data: {
  newPassword: string;
  forceChange?: boolean;
}) => adminApi.post<void>(`/admin/users/${userId}/reset-password`, data);

/**
 * 批准用户注册
 */
export const approveUser = (userId: number) =>
  adminApi.put<void>(`/admin/users/${userId}/approve`);

/**
 * 拒绝用户注册
 */
export const rejectUser = (userId: number, reason: string) =>
  adminApi.put<void>(`/admin/users/${userId}/reject`, { reason });
