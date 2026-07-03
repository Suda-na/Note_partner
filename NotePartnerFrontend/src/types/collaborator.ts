/**
 * 协作者相关类型定义
 */

// 协作者用户（用于下拉选择）
export interface CollaboratorUser {
  id: number;
  email: string;
  name: string;
  lastActive: string;
  profilePicture?: string;
}

// 协作者显示类型
export interface CollaboratorDisplay {
  id: number;
  email: string;
  name: string;
  avatar?: string;
  permission: 'read' | 'write' | 'admin';
}

// 创建协作者请求
export interface CreateCollaboratorRequest {
  noteId: number;
  email: string;
  permission: 'read' | 'write' | 'admin';
}

// 更新协作者请求
export interface UpdateCollaboratorRequest {
  noteId: number;
  userId: number;
  permission: 'read' | 'write' | 'admin';
}

// 删除协作者请求
export interface DeleteCollaboratorRequest {
  noteId: number;
  collaboratorEmail: string;
}

// 搜索用户响应
export interface SearchUsersResponse {
  users: CollaboratorUser[];
  total: number;
  page: number;
  pageSize: number;
}

// 协作者操作结果
export interface CollaboratorOperationResult {
  success: boolean;
  message: string;
  collaborator?: CollaboratorDisplay;
}