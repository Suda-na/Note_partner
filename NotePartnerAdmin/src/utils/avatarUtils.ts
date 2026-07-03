/**
 * 头像 URL 工具
 * 后端返回的头像地址可能是相对路径（如 /api/v1/files/proxy/avatars/xxx.jpg），
 * 需要拼接网关地址后才能被 <img> 直接加载。
 */
export const AVATAR_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080';

export const getAvatarUrl = (profilePicture: string | null | undefined): string | undefined => {
  if (!profilePicture) return undefined;
  if (profilePicture.startsWith('http://') || profilePicture.startsWith('https://')) {
    return profilePicture;
  }
  return `${AVATAR_BASE_URL}${profilePicture}`;
};
