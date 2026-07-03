import { useCallback, useEffect } from 'react';
import {
  Dialog, DialogContent, DialogActions,
  Button, Typography, Box, CircularProgress, alpha, useTheme
} from '@mui/material';
import { Warning as WarningIcon, Delete as DeleteIcon, Info as InfoIcon } from '@mui/icons-material';

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  confirmColor?: 'primary' | 'error' | 'warning';
  onConfirm: () => void;
  onCancel: () => void;
  loading?: boolean;
  type?: 'delete' | 'warning' | 'info';
}

export default function ConfirmDialog({
  open, title, message, confirmText = '确认', cancelText = '取消',
  confirmColor = 'primary', onConfirm, onCancel, loading = false, type = 'warning'
}: ConfirmDialogProps) {
  const theme = useTheme();

  // 键盘快捷键支持
  const handleKeyDown = useCallback((event: KeyboardEvent) => {
    if (!open) return;

    // Escape键取消
    if (event.key === 'Escape' && !loading) {
      event.preventDefault();
      onCancel();
      return;
    }

    // Enter键确认：仅当焦点不在按钮上时才触发，避免与 Cancel 按钮的默认点击行为冲突
    if (event.key === 'Enter' && !loading) {
      const activeTag = (document.activeElement?.tagName || '').toLowerCase();
      if (activeTag === 'button' || activeTag === 'a') {
        // 焦点在按钮/链接上，让其执行默认行为（如点击 Cancel）
        return;
      }
      event.preventDefault();
      onConfirm();
    }
  }, [open, loading, onConfirm, onCancel]);

  useEffect(() => {
    if (open) {
      document.addEventListener('keydown', handleKeyDown);
      return () => {
        document.removeEventListener('keydown', handleKeyDown);
      };
    }
  }, [open, handleKeyDown]);

  // 获取图标
  const getIcon = () => {
    switch (type) {
      case 'delete':
        return <DeleteIcon sx={{ fontSize: 28, color: theme.palette.error.main }} />;
      case 'warning':
        return <WarningIcon sx={{ fontSize: 28, color: theme.palette.warning.main }} />;
      case 'info':
        return <InfoIcon sx={{ fontSize: 28, color: theme.palette.info.main }} />;
      default:
        return <WarningIcon sx={{ fontSize: 28, color: theme.palette.warning.main }} />;
    }
  };

  // 获取图标背景色
  const getIconBgColor = () => {
    switch (type) {
      case 'delete':
        return alpha(theme.palette.error.main, 0.1);
      case 'warning':
        return alpha(theme.palette.warning.main, 0.1);
      case 'info':
        return alpha(theme.palette.info.main, 0.1);
      default:
        return alpha(theme.palette.warning.main, 0.1);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={loading ? undefined : onCancel}
      maxWidth="xs"
      fullWidth
      slotProps={{
        paper: {
          sx: {
            borderRadius: 3,
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
            overflow: 'hidden',
          },
        },
        transition: {
          timeout: {
            enter: 300,
            exit: 200,
          },
        },
      }}
    >
      {/* 头部装饰条 */}
      <Box
        sx={{
          height: 4,
          background: type === 'delete'
            ? `linear-gradient(90deg, ${theme.palette.error.main}, ${theme.palette.error.light})`
            : type === 'warning'
              ? `linear-gradient(90deg, ${theme.palette.warning.main}, ${theme.palette.warning.light})`
              : `linear-gradient(90deg, ${theme.palette.info.main}, ${theme.palette.info.light})`,
        }}
      />

      <DialogContent sx={{ pt: 3, pb: 2, px: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 2 }}>
          {/* 图标 */}
          <Box
            sx={{
              width: 48,
              height: 48,
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: getIconBgColor(),
              flexShrink: 0,
              mt: 0.5,
            }}
          >
            {getIcon()}
          </Box>

          {/* 内容 */}
          <Box sx={{ flex: 1 }}>
            <Typography
              variant="h6"
              sx={{
                fontWeight: 700,
                fontSize: '1.1rem',
                lineHeight: 1.4,
                mb: 1,
              }}
            >
              {title}
            </Typography>
            <Typography
              variant="body2"
              sx={{
                color: 'text.secondary',
                lineHeight: 1.6,
              }}
            >
              {message}
            </Typography>
          </Box>
        </Box>
      </DialogContent>

      <DialogActions sx={{ px: 3, pb: 3, pt: 1, gap: 1 }}>
        <Button
          onClick={onCancel}
          disabled={loading}
          sx={{
            borderRadius: 2,
            px: 3,
            py: 1,
            textTransform: 'none',
            fontWeight: 600,
            color: 'text.secondary',
            '&:hover': {
              backgroundColor: alpha(theme.palette.text.primary, 0.04),
            },
          }}
        >
          {cancelText}
        </Button>
        <Button
          onClick={onConfirm}
          color={confirmColor}
          variant="contained"
          disabled={loading}
          sx={{
            borderRadius: 2,
            px: 3,
            py: 1,
            textTransform: 'none',
            fontWeight: 600,
            minWidth: 100,
            position: 'relative',
            '&:hover': {
              boxShadow: `0 4px 12px ${alpha(theme.palette[confirmColor].main, 0.4)}`,
            },
          }}
        >
          {loading ? (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <CircularProgress size={18} color="inherit" />
              <span>处理中...</span>
            </Box>
          ) : (
            confirmText
          )}
        </Button>
      </DialogActions>

      {/* 键盘快捷键提示 */}
      <Box
        sx={{
          px: 3,
          pb: 2,
          pt: 0,
          display: 'flex',
          justifyContent: 'flex-end',
          gap: 2,
        }}
      >
        <Typography variant="caption" sx={{ color: 'text.disabled', fontSize: '0.7rem' }}>
          Enter 确认 · Esc 取消
        </Typography>
      </Box>
    </Dialog>
  );
}
