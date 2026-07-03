import { useCallback } from 'react';
import { useToast } from '../contexts/ToastContext';
import { getUserFriendlyMessage, extractErrorInfo } from '../utility/reduxutils/errorUtils';
import { logApiError, logComponentError, logNetworkError } from '../utility/errorLogger';

interface ErrorHandlerOptions {
  showToast?: boolean;
  logError?: boolean;
  customMessage?: string;
  onError?: (error: unknown) => void;
}

export const useErrorHandler = () => {
  const { error: showErrorToast, warning: showWarningToast } = useToast();

  const handleError = useCallback(
    (error: unknown, options: ErrorHandlerOptions = {}) => {
      const {
        showToast = true,
        logError = true,
        customMessage,
        onError,
      } = options;

      // 提取错误信息
      const errorInfo = extractErrorInfo(error);
      const message = customMessage || errorInfo.userMessage;

      // 记录错误日志
      if (logError) {
        logApiError(error, undefined, errorInfo.statusCode);
      }

      // 显示Toast通知
      if (showToast) {
        if (errorInfo.severity === 'high' || errorInfo.severity === 'critical') {
          showErrorToast(message);
        } else {
          showWarningToast(message);
        }
      }

      // 调用自定义错误处理回调
      onError?.(error);

      return errorInfo;
    },
    [showErrorToast, showWarningToast]
  );

  const handleApiError = useCallback(
    (error: unknown, endpoint?: string, options: ErrorHandlerOptions = {}) => {
      const errorInfo = extractErrorInfo(error);
      
      // 记录API错误
      logApiError(error, endpoint, errorInfo.statusCode);
      
      // 处理错误
      return handleError(error, options);
    },
    [handleError]
  );

  const handleNetworkError = useCallback(
    (message: string, url?: string, options: ErrorHandlerOptions = {}) => {
      // 记录网络错误
      logNetworkError(message, url);
      
      // 处理错误
      return handleError(new Error(message), {
        ...options,
        customMessage: options.customMessage || '网络连接失败，请检查网络',
      });
    },
    [handleError]
  );

  const handleComponentError = useCallback(
    (error: Error, componentStack?: string, options: ErrorHandlerOptions = {}) => {
      // 记录组件错误
      logComponentError(error, componentStack);
      
      // 处理错误
      return handleError(error, options);
    },
    [handleError]
  );

  // 用于RTK Query错误的便捷方法
  const handleQueryError = useCallback(
    (error: unknown, options: ErrorHandlerOptions = {}) => {
      const message = getUserFriendlyMessage(error);
      return handleError(error, {
        ...options,
        customMessage: options.customMessage || message,
      });
    },
    [handleError]
  );

  // 用于表单验证错误的便捷方法
  const handleValidationError = useCallback(
    (message: string, options: ErrorHandlerOptions = {}) => {
      return handleError(new Error(message), {
        ...options,
        showToast: options.showToast ?? true,
        logError: options.logError ?? false, // 验证错误通常不需要记录
      });
    },
    [handleError]
  );

  return {
    handleError,
    handleApiError,
    handleNetworkError,
    handleComponentError,
    handleQueryError,
    handleValidationError,
  };
};

export default useErrorHandler;