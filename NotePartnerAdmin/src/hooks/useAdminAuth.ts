import { useSelector } from 'react-redux';
import type { RootState } from '../redux/store';

export function useAdminAuth() {
  const { user, isAuthenticated, isInitialized } = useSelector((state: RootState) => state.auth);

  // 兼容 number 和 string 类型的 role（后端返回 number，前端存储可能为 string）
  const roleStr = String(user?.role ?? '');

  return {
    user,
    isAuthenticated,
    isInitialized,
    isSuperAdmin: roleStr === '1',
    isAdmin: roleStr === '1' || roleStr === '2',
  };
}
