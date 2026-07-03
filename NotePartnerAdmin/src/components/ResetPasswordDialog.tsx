import { useState, useEffect } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions,
  Button, Typography, Box, TextField, Checkbox, FormControlLabel,
  LinearProgress, Alert, InputAdornment, IconButton, Stack,
  alpha, useTheme, Chip
} from '@mui/material';
import {
  Lock as LockIcon,
  Visibility,
  VisibilityOff,
  Warning as WarningIcon,
  CheckCircle as CheckIcon,
  Security as SecurityIcon
} from '@mui/icons-material';

interface ResetPasswordDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: (newPassword: string, forceChange: boolean) => Promise<void>;
  userName: string;
  userEmail: string;
}

export default function ResetPasswordDialog({
  open,
  onClose,
  onConfirm,
  userName,
  userEmail,
}: ResetPasswordDialogProps) {
  const theme = useTheme();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [forceChange, setForceChange] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');

  // 密码强度检测
  const getPasswordStrength = (password: string) => {
    if (!password) return { level: 0, label: '', color: 'info' as const };
    let score = 0;
    if (password.length >= 8) score++;
    if (password.length >= 10) score++;
    if (/[A-Z]/.test(password)) score++;
    if (/[a-z]/.test(password)) score++;
    if (/[0-9]/.test(password)) score++;
    if (/[^A-Za-z0-9]/.test(password)) score++;

    if (score <= 2) return { level: 33, label: '弱', color: 'error' as const };
    if (score <= 4) return { level: 66, label: '中', color: 'warning' as const };
    return { level: 100, label: '强', color: 'success' as const };
  };

  const strength = getPasswordStrength(newPassword);

  // 表单验证
  const isPasswordValid = newPassword.length >= 8 && newPassword.length <= 16;
  const isConfirmValid = newPassword === confirmPassword && confirmPassword.length > 0;
  const canSubmit = isPasswordValid && isConfirmValid && !loading;

  // 重置状态
  useEffect(() => {
    if (open) {
      setNewPassword('');
      setConfirmPassword('');
      setForceChange(true);
      setShowPassword(false);
      setShowConfirm(false);
      setLoading(false);
      setSuccess(false);
      setError('');
    }
  }, [open]);

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setLoading(true);
    setError('');
    try {
      await onConfirm(newPassword, forceChange);
      setSuccess(true);
      setTimeout(() => {
        onClose();
      }, 1500);
    } catch (err: any) {
      setError(err.response?.data?.message || '重置密码失败，请稍后重试');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    if (!loading) {
      onClose();
    }
  };

  return (
    <Dialog
      open={open}
      onClose={handleClose}
      maxWidth="sm"
      fullWidth
      slotProps={{
        paper: {
          sx: {
            borderRadius: 3,
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
          },
        },
      }}
    >
      {/* 顶部装饰条 */}
      <Box
        sx={{
          height: 4,
          background: success
            ? `linear-gradient(90deg, ${theme.palette.success.main}, ${theme.palette.success.light})`
            : `linear-gradient(90deg, ${theme.palette.warning.main}, ${theme.palette.warning.light})`,
        }}
      />

      <DialogTitle component="div" sx={{ display: 'flex', alignItems: 'center', gap: 1.5, pb: 1 }}>
        <Box
          sx={{
            width: 40,
            height: 40,
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: success
              ? alpha(theme.palette.success.main, 0.1)
              : alpha(theme.palette.warning.main, 0.1),
          }}
        >
          {success ? (
            <CheckIcon sx={{ color: 'success.main', fontSize: 22 }} />
          ) : (
            <SecurityIcon sx={{ color: 'warning.main', fontSize: 22 }} />
          )}
        </Box>
        <Typography variant="h6" sx={{ fontWeight: 700, flex: 1 }}>
          {success ? '密码重置成功' : '重置用户密码'}
        </Typography>
      </DialogTitle>

      <DialogContent sx={{ pt: 2 }}>
        {success ? (
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', py: 3 }}>
            <CheckIcon sx={{ fontSize: 64, color: 'success.main', mb: 2 }} />
            <Typography variant="h6" sx={{ fontWeight: 600, color: 'success.main' }}>
              密码重置成功！
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1, textAlign: 'center' }}>
              新密码已生效，{forceChange && '用户下次登录时需要修改密码，'}
              请及时通知用户。
            </Typography>
          </Box>
        ) : (
          <>
            {/* 警告提示 */}
            <Alert
              severity="warning"
              icon={<WarningIcon />}
              sx={{
                mb: 3,
                borderRadius: 2,
                '& .MuiAlert-message': { width: '100%' },
              }}
            >
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                此操作将重置用户密码，请谨慎操作
              </Typography>
              <Typography variant="caption" color="text.secondary">
                重置后原密码将立即失效
              </Typography>
            </Alert>

            {/* 用户信息 */}
            <Box
              sx={{
                p: 2,
                mb: 3,
                bgcolor: 'grey.50',
                borderRadius: 2,
                border: '1px solid',
                borderColor: 'grey.200',
              }}
            >
              <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
                <Typography variant="body2" color="text.secondary">目标用户：</Typography>
                <Chip label={userName} size="small" color="primary" variant="outlined" />
                <Typography variant="body2" color="text.secondary">{userEmail}</Typography>
              </Stack>
            </Box>

            {/* 新密码输入 */}
            <TextField
              fullWidth
              type={showPassword ? 'text' : 'password'}
              label="新密码"
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                setError('');
              }}
              error={newPassword.length > 0 && !isPasswordValid}
              helperText={newPassword.length > 0 && !isPasswordValid ? '密码长度需要8-16位' : ''}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <LockIcon sx={{ color: 'text.disabled', fontSize: 20 }} />
                    </InputAdornment>
                  ),
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        onClick={() => setShowPassword(!showPassword)}
                        edge="end"
                        size="small"
                      >
                        {showPassword ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
                      </IconButton>
                    </InputAdornment>
                  ),
                },
              }}
              sx={{ mb: 1 }}
            />

            {/* 密码强度指示器 */}
            {newPassword.length > 0 && (
              <Box sx={{ mb: 2 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.5 }}>
                  <Typography variant="caption" color="text.secondary">密码强度</Typography>
                  <Chip label={strength.label} size="small" color={strength.color} variant="outlined" />
                </Box>
                <LinearProgress
                  variant="determinate"
                  value={strength.level}
                  color={strength.color}
                  sx={{ height: 4, borderRadius: 2 }}
                />
              </Box>
            )}

            {/* 确认密码 */}
            <TextField
              fullWidth
              type={showConfirm ? 'text' : 'password'}
              label="确认密码"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                setError('');
              }}
              error={confirmPassword.length > 0 && !isConfirmValid}
              helperText={confirmPassword.length > 0 && !isConfirmValid ? '两次输入的密码不一致' : ''}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <LockIcon sx={{ color: 'text.disabled', fontSize: 20 }} />
                    </InputAdornment>
                  ),
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        onClick={() => setShowConfirm(!showConfirm)}
                        edge="end"
                        size="small"
                      >
                        {showConfirm ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
                      </IconButton>
                    </InputAdornment>
                  ),
                },
              }}
              sx={{ mb: 2 }}
            />

            {/* 强制修改密码选项 */}
            <FormControlLabel
              control={
                <Checkbox
                  checked={forceChange}
                  onChange={(e) => setForceChange(e.target.checked)}
                  size="small"
                />
              }
              label={
                <Box>
                  <Typography variant="body2" sx={{ fontWeight: 500 }}>
                    强制用户下次登录修改密码
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    启用后用户首次登录时必须修改密码
                  </Typography>
                </Box>
              }
            />

            {/* 错误提示 */}
            {error && (
              <Alert severity="error" sx={{ mt: 2, borderRadius: 2 }}>
                {error}
              </Alert>
            )}
          </>
        )}
      </DialogContent>

      {!success && (
        <DialogActions sx={{ px: 3, pb: 3, pt: 1, gap: 1 }}>
          <Button
            onClick={handleClose}
            disabled={loading}
            sx={{
              borderRadius: 2,
              px: 3,
              textTransform: 'none',
              fontWeight: 600,
              color: 'text.secondary',
            }}
          >
            取消
          </Button>
          <Button
            onClick={handleSubmit}
            variant="contained"
            disabled={!canSubmit}
            color="warning"
            sx={{
              borderRadius: 2,
              px: 3,
              textTransform: 'none',
              fontWeight: 600,
              minWidth: 120,
              '&:hover': {
                boxShadow: `0 4px 12px ${alpha(theme.palette.warning.main, 0.4)}`,
              },
            }}
          >
            {loading ? '重置中...' : '确认重置'}
          </Button>
        </DialogActions>
      )}
    </Dialog>
  );
}
