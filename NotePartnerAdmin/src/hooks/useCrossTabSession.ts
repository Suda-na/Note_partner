/**
 * 跨标签页会话管理Hook
 * 用于监听跨标签页登录/退出事件
 */

import { useEffect, useCallback } from 'react';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import crossTabSession from '../utils/crossTabSession';
import { syncLogout, syncLogin } from '../redux/authSlice';
import type { AppDispatch } from '../redux/store';

interface UseCrossTabSessionOptions {
  /**
   * 是否启用跨标签页同步
   */
  enabled?: boolean;
  
  /**
   * 登出时的回调函数
   */
  onLogout?: () => void;
  
  /**
   * 登录时的回调函数
   */
  onLogin?: (userData: any) => void;
  
  /**
   * 会话冲突时的回调函数
   */
  onConflict?: (data: any) => void;
}

/**
 * 跨标签页会话管理Hook
 */
export function useCrossTabSession(options: UseCrossTabSessionOptions = {}) {
  const {
    enabled = true,
    onLogout,
    onLogin,
    onConflict,
  } = options;

  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();

  // 处理登出事件
  const handleLogout = useCallback(() => {
    if (import.meta.env.DEV) {
      console.log('[useCrossTabSession] 收到其他标签页登出事件');
    }
    dispatch(syncLogout());
    onLogout?.();
    navigate('/admin/login');
  }, [dispatch, navigate, onLogout]);

  // 处理登录事件
  const handleLogin = useCallback((event: any) => {
    if (import.meta.env.DEV) {
      console.log('[useCrossTabSession] 收到其他标签页登录事件');
    }
    if (event.data && typeof event.data === 'object' && event.data.id && event.data.email) {
      dispatch(syncLogin(event.data));
      onLogin?.(event.data);
    }
  }, [dispatch, onLogin]);

  // 处理会话冲突事件
  const handleConflict = useCallback((event: any) => {
    if (import.meta.env.DEV) {
      console.log('[useCrossTabSession] 收到会话冲突事件');
    }
    onConflict?.(event.data);
  }, [onConflict]);

  // 处理会话更新事件
  const handleSessionUpdate = useCallback((event: any) => {
    if (import.meta.env.DEV) {
      console.log('[useCrossTabSession] 收到会话更新事件:', event.data);
    }
    // 可以在这里处理会话更新逻辑
  }, []);

  useEffect(() => {
    if (!enabled) return;

    // 添加事件监听器
    const removeLogoutListener = crossTabSession.addEventListener('logout', handleLogout);
    const removeLoginListener = crossTabSession.addEventListener('login', handleLogin);
    const removeConflictListener = crossTabSession.addEventListener('session_conflict', handleConflict);
    const removeUpdateListener = crossTabSession.addEventListener('session_update', handleSessionUpdate);

    return () => {
      // 清理事件监听器
      removeLogoutListener();
      removeLoginListener();
      removeConflictListener();
      removeUpdateListener();
    };
  }, [enabled, handleLogout, handleLogin, handleConflict, handleSessionUpdate]);

  return {
    /**
     * 获取当前标签页ID
     */
    tabId: crossTabSession.getTabId(),
    
    /**
     * 通知登录事件
     */
    notifyLogin: crossTabSession.notifyLogin.bind(crossTabSession),
    
    /**
     * 通知登出事件
     */
    notifyLogout: crossTabSession.notifyLogout.bind(crossTabSession),
    
    /**
     * 通知会话更新
     */
    notifySessionUpdate: crossTabSession.notifySessionUpdate.bind(crossTabSession),
    
    /**
     * 检查是否为活跃标签页
     */
    isActiveTab: crossTabSession.isActiveTab.bind(crossTabSession),
  };
}

export default useCrossTabSession;