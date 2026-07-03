import type { ComponentType } from 'react';
import { Edit, Delete, ToggleOn, Person, Settings } from '@mui/icons-material';

/* ==================== 角色映射 ==================== */

export const ROLE_LABEL_MAP: Record<string, string> = {
  '1': '超级管理员',
  '2': '管理员',
  '3': '普通用户',
};

/**
 * 角色值格式化：兼容数字(1/2/3)和字符串("1"/"2"/"3")，统一返回中文角色名
 */
export function formatRole(role: unknown): string {
  if (role == null) return '未知';
  const key = String(role).trim();
  return ROLE_LABEL_MAP[key] || key || '未知';
}

export const ROLE_COLOR_MAP: Record<string, 'error' | 'warning' | 'default'> = {
  '1': 'error',
  '2': 'warning',
  '3': 'default',
};

export const ROLE_CHIP_MAP: Record<string, { label: string; color: 'error' | 'warning' | 'default' }> = {
  '1': { label: '超级管理员', color: 'error' },
  '2': { label: '管理员', color: 'warning' },
  '3': { label: '普通用户', color: 'default' },
};

/* ==================== 状态映射 ==================== */

export const STATUS_MAP: Record<string, { label: string; color: 'success' | 'error' | 'warning' | 'default' }> = {
  ACTIVE: { label: '正常', color: 'success' },
  INACTIVE: { label: '已禁用', color: 'default' },
  PENDING: { label: '待审核', color: 'warning' },
  REJECTED: { label: '已拒绝', color: 'error' },
};

/* ==================== 操作类型映射 ==================== */

export const OPERATION_LABELS: Record<string, string> = {
  UPDATE_USER_ROLE: '修改用户角色',
  UPDATE_USER_STATUS: '修改用户状态',
  DELETE_USER: '删除用户',
  DELETE_NOTE: '删除笔记',
  DELETE_LABEL: '删除标签',
  UPDATE_CONFIG: '更新系统配置',
  UPDATE_USER_INFO: '更新用户信息',
  APPROVE_USER: '批准用户',
  REJECT_USER: '拒绝用户',
  CREATE_LABEL: '创建标签',
  UPDATE_LABEL: '更新标签',
  MERGE_LABELS: '合并标签',
  BATCH_DELETE_NOTES: '批量删除笔记',
  BATCH_DELETE_LABELS: '批量删除标签',
  BATCH_TRASH_NOTES: '批量移入回收站',
  TRASH_NOTE: '移入回收站',
  RESTORE_NOTE: '恢复笔记',
  ARCHIVE_NOTE: '归档笔记',
  UNARCHIVE_NOTE: '取消归档',
  EMPTY_TRASH: '清空回收站',
};

export const OPERATION_COLOR_MAP: Record<string, 'info' | 'warning' | 'error' | 'success' | 'default'> = {
  UPDATE_USER_ROLE: 'info',
  UPDATE_USER_STATUS: 'warning',
  DELETE_USER: 'error',
  DELETE_NOTE: 'error',
  DELETE_LABEL: 'error',
  UPDATE_CONFIG: 'success',
  UPDATE_USER_INFO: 'info',
  APPROVE_USER: 'success',
  REJECT_USER: 'warning',
  CREATE_LABEL: 'success',
  UPDATE_LABEL: 'info',
  MERGE_LABELS: 'info',
  BATCH_DELETE_NOTES: 'error',
  BATCH_DELETE_LABELS: 'error',
  BATCH_TRASH_NOTES: 'warning',
  TRASH_NOTE: 'warning',
  RESTORE_NOTE: 'success',
  ARCHIVE_NOTE: 'info',
  UNARCHIVE_NOTE: 'info',
  EMPTY_TRASH: 'error',
};

export const OPERATION_ICON_MAP: Record<string, ComponentType<{ sx?: object }>> = {
  UPDATE_USER_ROLE: Edit,
  UPDATE_USER_STATUS: ToggleOn,
  DELETE_USER: Delete,
  DELETE_NOTE: Delete,
  DELETE_LABEL: Delete,
  UPDATE_CONFIG: Settings,
  UPDATE_USER_INFO: Edit,
  APPROVE_USER: Person,
  REJECT_USER: Person,
  CREATE_LABEL: Edit,
  UPDATE_LABEL: Edit,
  MERGE_LABELS: Edit,
  BATCH_DELETE_NOTES: Delete,
  BATCH_DELETE_LABELS: Delete,
  BATCH_TRASH_NOTES: Delete,
  TRASH_NOTE: Delete,
  RESTORE_NOTE: Edit,
  ARCHIVE_NOTE: Edit,
  UNARCHIVE_NOTE: Edit,
  EMPTY_TRASH: Delete,
};

/* ==================== 操作目标类型映射 ==================== */

export const TARGET_TYPE_LABELS: Record<string, string> = {
  USER: '用户',
  NOTE: '笔记',
  LABEL: '标签',
  SYSTEM_CONFIG: '系统配置',
  EMAIL_CONFIG: '邮件配置',
  AI_CONFIG: 'AI配置',
  CACHE: '缓存',
  KEYWORD_RULE: '关键词规则',
  TEMPLATE: '模板',
  CONTENT: '内容',
  ANALYTICS: '分析',
};

/* ==================== 渐变色 ==================== */

export const GRADIENTS = {
  indigo: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)',
  emerald: 'linear-gradient(135deg, #10b981 0%, #34d399 100%)',
  rose: 'linear-gradient(135deg, #f43f5e 0%, #fb7185 100%)',
  amber: 'linear-gradient(135deg, #f59e0b 0%, #fbbf24 100%)',
  blue: 'linear-gradient(135deg, #3b82f6 0%, #60a5fa 100%)',
};

export const PIE_COLORS = ['#6366f1', '#10b981', '#f43f5e', '#3b82f6', '#f59e0b'];
