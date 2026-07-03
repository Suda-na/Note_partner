import { useState } from 'react';
import { useNavigate, Link as RouterLink } from 'react-router-dom';
import {
  TextField, Button, Typography, Box, Alert, Link,
  InputAdornment, IconButton, useTheme
} from '@mui/material';
import { Visibility, VisibilityOff, LockOutlined, EmailOutlined, PersonOutlined, CheckCircleOutlined } from '@mui/icons-material';
import { adminSignup } from '../api/authApi';
import { EMAIL_REGEX, mapErrorMessage } from '../utils/authConstants';
import { textFieldSx, submitButtonSx, loadingSpinnerSx } from '../utils/authStyles';
import AuthLayout from '../components/AuthLayout';
import ThemeToggle from '../components/ThemeToggle';
import { useThemeMode } from '../hooks/useThemeMode';

// 密码强度正则表达式：必须包含数字、小写字母、大写字母、特殊字符，不能有空格，长度8-16位
const PWD_REGEX = /^(?=.*\d)(?=.*[a-z])(?=.*[A-Z])(?=.*[^a-zA-Z0-9])(?!.*\s).{8,16}$/;
const PWD_WARN = '密码必须包含数字、小写字母、大写字母、特殊字符，不能有空格，长度为8-16位';

export default function Register() {
  const navigate = useNavigate();
  const theme = useTheme();
  const { isDark, toggleMode } = useThemeMode();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [registerSuccess, setRegisterSuccess] = useState(false);
  const [pendingApproval, setPendingApproval] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!fullName.trim()) {
      setError('请输入姓名');
      return;
    }
    if (!email.trim()) {
      setError('请输入邮箱地址');
      return;
    }
    if (!EMAIL_REGEX.test(email)) {
      setError('请输入有效的邮箱地址');
      return;
    }
    if (!PWD_REGEX.test(password)) {
      setError(PWD_WARN);
      return;
    }
    if (password !== confirmPassword) {
      setError('两次输入的密码不一致');
      return;
    }

    setLoading(true);

    try {
      const response = await adminSignup(fullName, email, password, confirmPassword);
      // adminApi 已解包 R<T>，response.data 为 UserResponse
      const userData = response.data;
      setPendingApproval(userData?.status === 'PENDING');
      setRegisterSuccess(true);
    } catch (err: any) {
      if (err.response) {
        // 后端返回的错误
        const rawMsg = err.response.data?.object || err.response.data?.message || '注册失败，请稍后重试';
        const msg = mapErrorMessage(rawMsg);
        setError(msg);
      } else if (err.request) {
        // 网络错误
        setError('网络错误，请检查网络连接');
      } else {
        setError('注册失败，请稍后重试');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
    <AuthLayout
      subtitle="注册管理员账号"
      isDark={isDark}
      footer={
        <Box sx={{
          textAlign: 'center',
          mt: 2,
          pt: 2,
          borderTop: '1px solid',
          borderColor: 'divider',
        }}>
          <Typography
            variant="body2"
            sx={{
              color: 'text.secondary',
              fontSize: '0.85rem',
            }}
          >
            已有账号？{' '}
            <Link
              component={RouterLink}
              to="/admin/login"
              sx={{
                color: '#0ea5e9',
                fontWeight: 600,
                textDecoration: 'none',
                '&:hover': {
                  textDecoration: 'underline',
                },
              }}
            >
              立即登录
            </Link>
          </Typography>
        </Box>
      }
    >
      {registerSuccess ? (
        /* 注册成功页面 */
        <Box sx={{ textAlign: 'center' }}>
          <Box sx={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 80,
            height: 80,
            borderRadius: '50%',
            background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
            boxShadow: '0 8px 32px rgba(16,185,129,0.4)',
            mb: 3,
            animation: 'float 3s ease-in-out infinite',
          }}>
            <CheckCircleOutlined sx={{ fontSize: 44, color: '#fff' }} />
          </Box>
          <Typography
            variant="h5"
            sx={{
              fontWeight: 800,
              color: '#059669',
              mb: 1.5,
            }}
          >
            注册成功
          </Typography>
          <Typography
            variant="body1"
            sx={{
              color: 'text.secondary',
              mb: 1,
              lineHeight: 1.6,
            }}
          >
            {pendingApproval
              ? '您的管理员账号已提交，需等待审批通过后方可登录。'
              : '您的管理员账号已成功创建，现在可以使用新账号登录。'}
          </Typography>
          {pendingApproval && (
            <Alert
              severity="info"
              sx={{
                mb: 3,
                borderRadius: 2,
                textAlign: 'left',
                '& .MuiAlert-icon': { alignItems: 'center' },
              }}
            >
              <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.5 }}>
                等待管理员审批
              </Typography>
              <Typography variant="body2" color="text.secondary">
                您的注册申请已提交，请等待管理员审批通过后方可登录。审批通过前尝试登录将被拒绝。
              </Typography>
            </Alert>
          )}
          <Button
            fullWidth
            variant="contained"
            size="large"
            onClick={() => navigate('/admin/login')}
            sx={{
              py: 1.6,
              borderRadius: 2.5,
              fontWeight: 700,
              fontSize: '1rem',
              letterSpacing: '0.05em',
              textTransform: 'none',
              background: 'linear-gradient(135deg, #0ea5e9 0%, #0284c7 100%)',
              boxShadow: '0 4px 20px rgba(14, 165, 233, 0.3)',
              transition: 'all 0.3s ease',
              '&:hover': {
                background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
                boxShadow: '0 6px 28px rgba(14, 165, 233, 0.4)',
                transform: 'translateY(-1px)',
              },
            }}
          >
            前往登录
          </Button>
        </Box>
      ) : (
        <>
          {error && (
            <Alert
              severity="error"
              aria-live="polite"
              sx={{
                mb: 3,
                borderRadius: 2,
                animation: 'fadeInUp 0.3s ease-out',
                '& .MuiAlert-icon': { alignItems: 'center' },
              }}
            >
              {error}
            </Alert>
          )}

          <form onSubmit={handleSubmit}>
            <TextField
              fullWidth
              label="姓名"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              margin="normal"
              required
              autoFocus
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <PersonOutlined sx={{ color: 'text.disabled', fontSize: 20 }} />
                    </InputAdornment>
                  ),
                },
              }}
              sx={textFieldSx(theme, isDark)}
            />
            <TextField
              fullWidth
              label="邮箱地址"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              margin="normal"
              required
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <EmailOutlined sx={{ color: isDark ? 'rgba(148, 163, 184, 0.4)' : 'rgba(71, 85, 105, 0.5)', fontSize: 20 }} />
                    </InputAdornment>
                  ),
                },
              }}
              sx={textFieldSx(theme, isDark)}
            />
            <TextField
              fullWidth
              label="密码"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              margin="normal"
              required
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <LockOutlined sx={{ color: isDark ? 'rgba(148, 163, 184, 0.4)' : 'rgba(71, 85, 105, 0.5)', fontSize: 20 }} />
                    </InputAdornment>
                  ),
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        onClick={() => setShowPassword(!showPassword)}
                        edge="end"
                        size="small"
                        aria-label={showPassword ? '隐藏密码' : '显示密码'}
                        sx={{ color: isDark ? 'rgba(148, 163, 184, 0.4)' : 'rgba(71, 85, 105, 0.5)', '&:hover': { color: '#0ea5e9' } }}
                      >
                        {showPassword ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
                      </IconButton>
                    </InputAdornment>
                  ),
                },
              }}
              sx={textFieldSx(theme, isDark)}
            />
            <TextField
              fullWidth
              label="确认密码"
              type={showConfirmPassword ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              margin="normal"
              required
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <LockOutlined sx={{ color: isDark ? 'rgba(148, 163, 184, 0.4)' : 'rgba(71, 85, 105, 0.5)', fontSize: 20 }} />
                    </InputAdornment>
                  ),
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        edge="end"
                        size="small"
                        aria-label={showConfirmPassword ? '隐藏确认密码' : '显示确认密码'}
                        sx={{ color: isDark ? 'rgba(148, 163, 184, 0.4)' : 'rgba(71, 85, 105, 0.5)', '&:hover': { color: '#0ea5e9' } }}
                      >
                        {showConfirmPassword ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
                      </IconButton>
                    </InputAdornment>
                  ),
                },
              }}
              sx={textFieldSx(theme, isDark)}
            />

            <Button
              type="submit"
              fullWidth
              variant="contained"
              size="large"
              disabled={loading}
              sx={submitButtonSx(loading, theme, isDark)}
            >
              {loading ? (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                  <Box sx={loadingSpinnerSx} />
                  正在注册...
                </Box>
              ) : (
                '注 册'
              )}
            </Button>
          </form>
        </>
      )}
    </AuthLayout>
    <ThemeToggle isDark={isDark} onToggle={toggleMode} />
    </>
  );
}
