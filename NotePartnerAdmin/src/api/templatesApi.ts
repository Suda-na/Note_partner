import adminApi, { ApiError } from './adminApi';

export interface NoteTemplate {
  id: number;
  name: string;
  description: string;
  content: string;
  category: string;
  icon: string;
  isSystem: boolean;
  userId: number | null;
  usageCount: number;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TemplatePage {
  content: NoteTemplate[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}

export interface TemplateStats {
  totalCount: number;
  systemCount: number;
  userCount: number;
}

export interface CreateTemplateParams {
  name: string;
  description?: string;
  content?: string;
  category?: string;
  icon?: string;
  isSystem?: boolean;
}

export interface UpdateTemplateParams {
  name?: string;
  description?: string;
  content?: string;
  category?: string;
  icon?: string;
  isSystem?: boolean;
}

export async function getTemplates(
  page: number = 0,
  size: number = 10,
  keyword?: string,
  category?: string,
  isSystem?: boolean
): Promise<TemplatePage> {
  const params: Record<string, string | number | boolean> = { page, size };
  if (keyword) params.keyword = keyword;
  if (category) params.category = category;
  if (isSystem !== undefined) params.isSystem = isSystem;
  try {
    const res = await adminApi.get<TemplatePage>('/admin/templates', { params });
    return res.data;
  } catch (error) {
    throw error instanceof ApiError ? error : new ApiError({
      message: '获取模板列表失败',
      userMessage: '获取模板列表失败',
      errorCode: 'TEMPLATE_LIST_FAILED',
      originalError: error as any,
    });
  }
}

export async function getTemplateStats(): Promise<TemplateStats> {
  try {
    const res = await adminApi.get<TemplateStats>('/admin/templates/stats');
    return res.data;
  } catch (error) {
    throw error instanceof ApiError ? error : new ApiError({
      message: '获取模板统计失败',
      userMessage: '获取模板统计失败',
      errorCode: 'TEMPLATE_STATS_FAILED',
      originalError: error as any,
    });
  }
}

export async function getTemplate(id: number): Promise<NoteTemplate> {
  try {
    const res = await adminApi.get<NoteTemplate>(`/admin/templates/${id}`);
    return res.data;
  } catch (error) {
    throw error instanceof ApiError ? error : new ApiError({
      message: '获取模板详情失败',
      userMessage: '获取模板详情失败',
      errorCode: 'TEMPLATE_DETAIL_FAILED',
      originalError: error as any,
    });
  }
}

export async function createTemplate(params: CreateTemplateParams): Promise<NoteTemplate> {
  try {
    const res = await adminApi.post<NoteTemplate>('/admin/templates', params);
    return res.data;
  } catch (error) {
    throw error instanceof ApiError ? error : new ApiError({
      message: '创建模板失败',
      userMessage: '创建模板失败',
      errorCode: 'TEMPLATE_CREATE_FAILED',
      originalError: error as any,
    });
  }
}

export async function updateTemplate(id: number, params: UpdateTemplateParams): Promise<NoteTemplate> {
  try {
    const res = await adminApi.put<NoteTemplate>(`/admin/templates/${id}`, params);
    return res.data;
  } catch (error) {
    throw error instanceof ApiError ? error : new ApiError({
      message: '更新模板失败',
      userMessage: '更新模板失败',
      errorCode: 'TEMPLATE_UPDATE_FAILED',
      originalError: error as any,
    });
  }
}

export async function deleteTemplate(id: number): Promise<void> {
  try {
    await adminApi.delete(`/admin/templates/${id}`);
  } catch (error) {
    throw error instanceof ApiError ? error : new ApiError({
      message: '删除模板失败',
      userMessage: '删除模板失败',
      errorCode: 'TEMPLATE_DELETE_FAILED',
      originalError: error as any,
    });
  }
}
