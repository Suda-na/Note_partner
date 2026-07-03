import { useState, useEffect, useRef } from 'react';
import { useNavigate, Link as RouterLink } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import {
  TextField, Button, Typography, Box, Alert, Link,
  InputAdornment, IconButton, useTheme
} from '@mui/material';
import { Visibility, VisibilityOff, LockOutlined, EmailOutlined, WifiOff, SignalWifiStatusbar4Bar } from '@mui/icons-material';
import { adminLogin } from '../api/authApi';
import { setCredentials } from '../redux/authSlice';
import networkMonitor from '../utils/networkMonitor';
import { EMAIL_REGEX, mapErrorMessage } from '../utils/authConstants';
import { extractErrorMessage } from '../utils/errorUtils';
import { textFieldSx, submitButtonSx, loadingSpinnerSx } from '../utils/authStyles';
import AuthLayout from '../components/AuthLayout';
import ThemeToggle from '../components/ThemeToggle';
import { useThemeMode } from '../hooks/useThemeMode';

export default function Login() {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const theme = useTheme();
  const { isDark, toggleMode } = useThemeMode();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [networkStatus, setNetworkStatus] = useState(networkMonitor.getStatus());
  const errorRef = useRef(error);
  errorRef.current = error;

  // 监听网络状态变化
  useEffect(() => {
    const unsubscribe = networkMonitor.subscribe((status) => {
      setNetworkStatus(status);
      // 网络恢复时清除网络错误
      if (status.isOnline && errorRef.current.includes('网络')) {
        setError('');
      }
    });
    return unsubscribe;
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    
    // 检查网络状态
    if (!networkMonitor.isOnline()) {
      setError('网络连接已断开，请检查网络设置');
      return;
    }
    
    // 前端验证
    if (!email.trim()) {
      setError('请输入邮箱地址');
      return;
    }
    if (!EMAIL_REGEX.test(email)) {
      setError('请输入有效的邮箱地址');
      return;
    }
    if (!password.trim()) {
      setError('请输入密码');
      return;
    }
    
    setLoading(true);

    try {
      const response = await adminLogin(email, password);
      // adminApi 已解包 R<T>，response.data 即为后端返回的 object（用户信息）
      const userData = response.data;

      const role = userData.role;
      const roleNum = Number(role);
      const isSuperAdmin = roleNum === 1 || role === 'SUPER_ADMIN' || role === '1';
      const isAdmin = roleNum === 2 || role === 'ADMIN' || role === '2';
      if (!isSuperAdmin && !isAdmin) {
        setError('该账号不是管理员账号，无法登录管理后台');
        setLoading(false);
        return;
      }

      dispatch(setCredentials({
        id: userData.id,
        fullName: userData.fullName,
        email: userData.email,
        role: String(userData.role),
        profilePicture: userData.profilePicture,
      }));

      // Token自动刷新已在adminLogin中处理
      // 如果响应中包含expiresIn，会自动启动定时刷新

      // 注意：setCredentials reducer 已包含 crossTabSession.notifyLogin 调用，
      // 此处无需重复通知其他标签页

      navigate('/admin/dashboard');
    } catch (err: any) {
      // 优先使用自定义错误消息
      if (err.userMessage) {
        setError(err.userMessage);
      } else {
        const rawMsg = extractErrorMessage(err) || '登录失败，请检查邮箱和密码';
        const msg = mapErrorMessage(rawMsg);
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
    <AuthLayout
      subtitle="请使用管理员账号登录"
      isDark={isDark}
      footer={
        <Box sx={{
          textAlign: 'center',
          mt: 2.5,
          pt: 2.5,
          borderTop: isDark ? '1px solid rgba(56, 189, 248, 0.1)' : '1px solid rgba(14, 165, 233, 0.15)',
        }}>
          <Typography
            variant="body2"
            sx={{
              color: isDark ? 'rgba(148, 163, 184, 0.6)' : 'rgba(71, 85, 105, 0.7)',
              fontSize: '0.85rem',
              transition: 'color 0.3s ease',
            }}
          >
            还没有账号？{' '}
            <Link
              component={RouterLink}
              to="/admin/register"
              sx={{
                color: '#0ea5e9',
                fontWeight: 600,
                textDecoration: 'none',
                transition: 'color 0.2s ease',
                '&:hover': {
                  color: '#38bdf8',
                  textDecoration: 'underline',
                },
              }}
            >
              立即注册
            </Link>
          </Typography>
          <Link
            component={RouterLink}
            to="/admin/forgot-password"
            sx={{
              display: 'inline-block',
              mt: 1,
              color: isDark ? 'rgba(148, 163, 184, 0.4)' : 'rgba(71, 85, 105, 0.5)',
              fontSize: '0.8rem',
              textDecoration: 'none',
              transition: 'color 0.2s ease',
              '&:hover': {
                color: '#0ea5e9',
                textDecoration: 'underline',
              },
            }}
          >
            忘记密码？
          </Link>
        </Box>
      }
    >
      {/* 网络状态指示器 */}
      {!networkStatus.isOnline && (
        <Alert
          severity="warning"
          icon={<WifiOff />}
          sx={{
            mb: 2,
            borderRadius: 2,
            backgroundColor: isDark ? 'rgba(245, 158, 11, 0.1)' : 'rgba(245, 158, 11, 0.08)',
            color: isDark ? '#fbbf24' : '#d97706',
            border: isDark ? '1px solid rgba(245, 158, 11, 0.2)' : '1px solid rgba(245, 158, 11, 0.15)',
            animation: 'fadeInUp 0.3s ease-out',
            '& .MuiAlert-icon': { alignItems: 'center', color: isDark ? '#fbbf24' : '#d97706' },
          }}
        >
          网络连接已断开，请检查网络设置
        </Alert>
      )}
      
      {networkStatus.isOnline && networkStatus.quality === 'slow' && (
        <Alert
          severity="info"
          icon={<SignalWifiStatusbar4Bar />}
          sx={{
            mb: 2,
            borderRadius: 2,
            backgroundColor: isDark ? 'rgba(14, 165, 233, 0.1)' : 'rgba(14, 165, 233, 0.08)',
            color: isDark ? '#38bdf8' : '#0284c7',
            border: isDark ? '1px solid rgba(14, 165, 233, 0.2)' : '1px solid rgba(14, 165, 233, 0.15)',
            animation: 'fadeInUp 0.3s ease-out',
            '& .MuiAlert-icon': { alignItems: 'center', color: isDark ? '#38bdf8' : '#0284c7' },
          }}
        >
          网络较慢，请求可能需要更长时间
        </Alert>
      )}

      {error && (
        <Alert
          severity="error"
          aria-live="polite"
          sx={{
            mb: 2.5,
            borderRadius: 2,
            backgroundColor: isDark ? 'rgba(239, 68, 68, 0.1)' : 'rgba(239, 68, 68, 0.06)',
            color: isDark ? '#f87171' : '#dc2626',
            border: isDark ? '1px solid rgba(239, 68, 68, 0.2)' : '1px solid rgba(239, 68, 68, 0.12)',
            animation: 'fadeInUp 0.3s ease-out',
            '& .MuiAlert-icon': { alignItems: 'center', color: isDark ? '#f87171' : '#dc2626' },
          }}
        >
          {error}
        </Alert>
      )}

      <form onSubmit={handleSubmit}>
        <TextField
          fullWidth
          label="邮箱地址"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          margin="normal"
          required
          autoFocus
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
                    sx={{ 
                      color: isDark ? 'rgba(148, 163, 184, 0.4)' : 'rgba(71, 85, 105, 0.5)', 
                      transition: 'color 0.2s ease',
                      '&:hover': { color: '#0ea5e9' } 
                    }}
                  >
                    {showPassword ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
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
              正在验证...
            </Box>
          ) : (
            '登录'
          )}
        </Button>
      </form>
    </AuthLayout>
    <ThemeToggle isDark={isDark} onToggle={toggleMode} />
    </>
  );
}
