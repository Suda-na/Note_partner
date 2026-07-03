/**
 * API 响应类型定义
 * 用于替代 any 类型，提供完整的类型安全
 */

// 分页参数
export interface PaginationParams {
  page?: number;
  size?: number;
}

// 分页响应状态
export interface PaginationState {
  currentPage: number;
  pageSize: number;
  totalElements: number;
  totalPages: number;
  hasNext: boolean;
}

// Spring Data Page 响应格式
export interface SpringDataPage<T> {
  content: T[];
  number: number;
  size: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
  first: boolean;
  numberOfElements: number;
  empty: boolean;
}

// 通用 API 响应包装
export interface ApiResponse<T> {
  object: T;
  message?: string;
  success?: boolean;
  timestamp?: string;
}

// 分页 API 响应
export interface PaginatedApiResponse<T> {
  object: SpringDataPage<T>;
  message?: string;
  success?: boolean;
}

// 笔记相关类型
export interface NoteImage {
  id: number;
  url: string;
  filename: string;
  size: number;
  mimeType: string;
}

export interface ListItem {
  id?: number;
  content: string;
  checked: boolean;
  order: number;
}

export interface Label {
  id: number;
  name: string;
  color?: string;
}

export interface Collaborator {
  id: number;
  email: string;
  username: string;
  avatar?: string;
  permission: 'read' | 'write' | 'admin';
}

// 笔记基础类型
export interface NoteBase {
  id: number;
  title: string;
  content: string;
  color: string;
  pinned: boolean;
  archived: boolean;
  trashed: boolean;
  reminder: string | null;
  createdAt: string;
  updatedAt: string;
  userId: number;
}

// 创建笔记请求
export interface CreateNoteType {
  title: string;
  content: string;
  color?: string;
  pinned?: boolean;
  archived?: boolean;
  reminder?: string | null;
  labels?: number[];
  collaborators?: number[];
  images?: File[];
  listItems?: ListItem[];
  isListNote?: boolean;
}

// 更新笔记请求
export interface UpdateNoteType extends NoteBase {
  labels: Label[];
  collaborators: Collaborator[];
  images: NoteImage[];
  listItems: ListItem[];
  isListNote: boolean;
}

// 更新颜色请求
export interface UpdateColorType {
  noteId: number;
  color: string;
}

// 笔记状态（Redux store）
export interface NotesStateType {
  notes: UpdateNoteType[];
  notesById: Record<number, UpdateNoteType>;
  pagination: PaginationState;
}

// 按 ID 转换类型
export interface ByIdTransformType {
  [key: string]: UpdateNoteType[];
}

// 所有分类笔记类型
export interface AllCategoriesNotesType {
  pinned: UpdateNoteType[];
  others: UpdateNoteType[];
  archived: UpdateNoteType[];
  trashed: UpdateNoteType[];
  reminder: UpdateNoteType[];
}

// 用户相关类型
export interface UserProfile {
  id: number;
  username: string;
  email: string;
  avatar?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuthResponse {
  user: UserProfile;
  token: string;
  refreshToken?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  username: string;
  email: string;
  password: string;
}

export interface ChangePasswordRequest {
  oldPassword: string;
  newPassword: string;
}

// 标签相关类型
export interface CreateLabelRequest {
  name: string;
  color?: string;
}

export interface UpdateLabelRequest {
  id: number;
  name?: string;
  color?: string;
}

// 协作者相关类型
export interface AddCollaboratorRequest {
  noteId: number;
  email: string;
  permission: 'read' | 'write' | 'admin';
}

export interface UpdateCollaboratorRequest {
  noteId: number;
  userId: number;
  permission: 'read' | 'write' | 'admin';
}

// 错误响应
export interface ApiError {
  message: string;
  status: number;
  timestamp: string;
  path?: string;
  errors?: Record<string, string[]>;
}

// 通用查询参数
export interface QueryParams {
  page?: number;
  size?: number;
  sort?: string;
  order?: 'asc' | 'desc';
  search?: string;
}

// 笔记查询参数
export interface NoteQueryParams extends QueryParams {
  labelId?: number;
  color?: string;
  pinned?: boolean;
  archived?: boolean;
  trashed?: boolean;
  hasReminder?: boolean;
}