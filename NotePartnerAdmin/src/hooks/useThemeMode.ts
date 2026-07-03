import { useState, useEffect, useCallback } from 'react';

type ThemeMode = 'light' | 'dark';

const STORAGE_KEY = 'notePartnerThemeMode';

export function useThemeMode() {
  const [mode, setMode] = useState<ThemeMode>(() => {
    // 从localStorage读取保存的主题
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') {
      return saved;
    }
    // 默认跟随系统偏好
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  // 保存主题到localStorage
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, mode);
    // 更新document的data-theme属性，方便CSS使用
    document.documentElement.setAttribute('data-theme', mode);
  }, [mode]);

  // 监听系统主题变化
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (e: MediaQueryListEvent) => {
      // 只有当用户没有手动设置过主题时才跟随系统
      const saved = localStorage.getItem(STORAGE_KEY);
      if (!saved) {
        setMode(e.matches ? 'dark' : 'light');
      }
    };

    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  const toggleMode = useCallback(() => {
    setMode(prev => prev === 'light' ? 'dark' : 'light');
  }, []);

  const isDark = mode === 'dark';

  return { mode, isDark, toggleMode, setMode };
}