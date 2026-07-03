import React, { useEffect, ReactNode } from 'react';
import { useToast } from '../contexts/ToastContext';
import { errorLogger } from '../utility/errorLogger';
import { getUserFriendlyMessage } from '../utility/reduxutils/errorUtils';

interface GlobalErrorHandlerProps {
  children: ReactNode;
}

export const GlobalErrorHandler: React.FC<GlobalErrorHandlerProps> = ({ children }) => {
  const { error: showErrorToast } = useToast();

  useEffect(() => {
    // 处理未捕获的Promise rejection
    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      event.preventDefault();
      
      const error = event.reason;
      const message = getUserFriendlyMessage(error);
      
      // 记录错误
      errorLogger.log('unknown', 'high', `未捕获的Promise rejection: ${message}`, {
        originalError: error,
        stack: error?.stack,
      });
      
      // 显示Toast通知
      showErrorToast(message, 8000);
    };

    // 处理全局JavaScript错误
    const handleGlobalError = (event: ErrorEvent) => {
      // 忽略一些常见的无害错误
      if (event.message?.includes('ResizeObserver loop limit exceeded')) {
        return;
      }
      
      const message = event.message || '发生未知错误';
      
      // 记录错误
      errorLogger.log('unknown', 'high', `全局JavaScript错误: ${message}`, {
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
        stack: event.error?.stack,
      });
      
      // 显示Toast通知
      showErrorToast(message, 8000);
    };

    // 添加事件监听器
    window.addEventListener('unhandledrejection', handleUnhandledRejection);
    window.addEventListener('error', handleGlobalError);

    // 清理事件监听器
    return () => {
      window.removeEventListener('unhandledrejection', handleUnhandledRejection);
      window.removeEventListener('error', handleGlobalError);
    };
  }, [showErrorToast]);

  return <>{children}</>;
};

// 用于在组件中处理API错误的Hook
export const useApiErrorHandler = () => {
  const { error: showErrorToast } = useToast();

  const handleApiError = (error: unknown, customMessage?: string) => {
    const message = customMessage || getUserFriendlyMessage(error);
    showErrorToast(message, 6000);
    return message;
  };

  return { handleApiError };
};

export default GlobalErrorHandler;