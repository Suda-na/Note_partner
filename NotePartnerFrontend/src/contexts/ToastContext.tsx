import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import { Alert, AlertColor, Snackbar, SnackbarOrigin } from '@mui/material';

export interface ToastMessage {
  id: string;
  message: string;
  severity: AlertColor;
  duration?: number;
  action?: ReactNode;
}

interface ToastContextType {
  toasts: ToastMessage[];
  showToast: (message: string, severity?: AlertColor, duration?: number, action?: ReactNode) => string;
  hideToast: (id: string) => void;
  clearAllToasts: () => void;
  success: (message: string, duration?: number) => string;
  error: (message: string, duration?: number) => string;
  warning: (message: string, duration?: number) => string;
  info: (message: string, duration?: number) => string;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

interface ToastProviderProps {
  children: ReactNode;
  maxToasts?: number;
  anchorOrigin?: SnackbarOrigin;
}

export const ToastProvider: React.FC<ToastProviderProps> = ({
  children,
  maxToasts = 5,
  anchorOrigin = { vertical: 'top', horizontal: 'right' },
}) => {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const generateId = useCallback(() => {
    return `toast-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }, []);

  const showToast = useCallback(
    (message: string, severity: AlertColor = 'info', duration: number = 6000, action?: ReactNode) => {
      const id = generateId();
      const newToast: ToastMessage = { id, message, severity, duration, action };

      setToasts((prev) => {
        const updated = [...prev, newToast];
        // 限制最大数量，移除最旧的
        if (updated.length > maxToasts) {
          return updated.slice(updated.length - maxToasts);
        }
        return updated;
      });

      return id;
    },
    [generateId, maxToasts]
  );

  const hideToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  const clearAllToasts = useCallback(() => {
    setToasts([]);
  }, []);

  const success = useCallback(
    (message: string, duration?: number) => showToast(message, 'success', duration),
    [showToast]
  );

  const error = useCallback(
    (message: string, duration?: number) => showToast(message, 'error', duration || 8000),
    [showToast]
  );

  const warning = useCallback(
    (message: string, duration?: number) => showToast(message, 'warning', duration),
    [showToast]
  );

  const info = useCallback(
    (message: string, duration?: number) => showToast(message, 'info', duration),
    [showToast]
  );

  return (
    <ToastContext.Provider
      value={{
        toasts,
        showToast,
        hideToast,
        clearAllToasts,
        success,
        error,
        warning,
        info,
      }}
    >
      {children}
      <ToastContainer toasts={toasts} hideToast={hideToast} anchorOrigin={anchorOrigin} />
    </ToastContext.Provider>
  );
};

interface ToastContainerProps {
  toasts: ToastMessage[];
  hideToast: (id: string) => void;
  anchorOrigin: SnackbarOrigin;
}

const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, hideToast, anchorOrigin }) => {
  return (
    <>
      {toasts.map((toast, index) => (
        <Snackbar
          key={toast.id}
          open={true}
          autoHideDuration={toast.duration}
          onClose={() => hideToast(toast.id)}
          anchorOrigin={anchorOrigin}
          style={{
            top: `${(index + 1) * 60}px`,
          }}
        >
          <Alert
            onClose={() => hideToast(toast.id)}
            severity={toast.severity}
            variant="filled"
            elevation={6}
            sx={{
              minWidth: '300px',
              maxWidth: '500px',
              '& .MuiAlert-message': {
                width: '100%',
              },
            }}
            action={toast.action}
          >
            {toast.message}
          </Alert>
        </Snackbar>
      ))}
    </>
  );
};

export const useToast = (): ToastContextType => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};

export default ToastContext;