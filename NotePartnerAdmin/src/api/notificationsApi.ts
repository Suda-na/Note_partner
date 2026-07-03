import adminApi from './adminApi';

export interface NotificationCount {
  pendingUsers: number;
  total: number;
}

// 获取通知计数（待审批用户数等）
export const getNotificationCount = () =>
  adminApi.get<NotificationCount>('/admin/notifications/count');
