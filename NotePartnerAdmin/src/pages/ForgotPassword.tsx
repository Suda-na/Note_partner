import { useState, useEffect } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import {
  TextField, Button, Typography, Box, Alert, Link, Stepper, Step, StepLabel,
  InputAdornment, IconButton, useTheme
} from '@mui/material';
import { EmailOutlined, LockOutlined, Visibility, VisibilityOff, MarkEmailRead, CheckCircleOutlined } from '@mui/icons-material';
import { adminForgotPassword, adminVerifyOtp, adminResetPassword } from '../api/authApi';
import { extractErrorMessage } from '../utils/errorUtils';
import { EMAIL_REGEX } from '../utils/authConstants';
import { textFieldSx, submitButtonSx, loadingSpinnerSx } from '../utils/authStyles';
import AuthLayout from '../components/AuthLayout';
import ThemeToggle from '../components/ThemeToggle';
import { useThemeMode } from '../hooks/useThemeMode';

type StepType = 'email' | 'otp' | 'reset' | 'success';

const steps = ['输入邮箱', '验证身份', '重置密码'];

export default function ForgotPassword() {
  const theme = useTheme();
  const { isDark, toggleMode } = useThemeMode();

  const [step, setStep] = useState<StepType>('email');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [countdown, setCountdown] = useState(0);
  const [loading, setLoading] = useState(false);

  // 发送冷却倒计时
  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [countdown]);

  const activeStep = step === 'email' ? 0 : step === 'otp' ? 1 : 2;

  // 发送验证码
  const handleSendCode = async () => {
    if (!email.trim()) {
      setError('请输入邮箱地址');
      return;
    }
    if (!EMAIL_REGEX.test(email)) {
      setError('请输入有效的邮箱地址');
      return;
    }

    setError('');
    setInfoMsg('');
    setLoading(true);

    try {
      await adminForgotPassword(email);
      // 端点返回 R<Void>，成功即表示邮件已发送（失败会抛异常）
      setInfoMsg('重置密码的验证码已发送至您的邮箱，请查收。');
      setCountdown(60);
      setStep('otp');
    } catch (err) {
      setError(extractErrorMessage(err) || '发送失败，请检查邮箱地址是否正确');
    } finally {
      setLoading(false);
    }
  };

  // 验证 OTP
  const handleVerifyOtp = async () => {
    if (!otp.trim()) {
      setError('请输入验证码');
      return;
    }
    if (otp.length !== 6) {
      setError('验证码为6位数字');
      return;
    }

    setError('');
    setLoading(true);

    try {
      const res = await adminVerifyOtp(email, otp);
      const isValid = res.data;
      if (isValid) {
        setStep('reset');
        setInfoMsg('');
      } else {
        setError('验证码错误或已过期');
      }
    } catch (err) {
      setError(extractErrorMessage(err) || '验证码错误或已过期');
    } finally {
      setLoading(false);
    }
  };

  // 重置密码
  const handleResetPassword = async () => {
    if (!newPassword.trim()) {
      setError('请输入新密码');
      return;
    }
    if (newPassword.length < 8 || newPassword.length > 16) {
      setError('密码长度需为8-16位');
      return;
    }
    if (!/[a-z]/.test(newPassword)) {
      setError('密码需包含小写字母');
      return;
    }
    if (!/[A-Z]/.test(newPassword)) {
      setError('密码需包含大写字母');
      return;
    }
    if (!/\d/.test(newPassword)) {
      setError('密码需包含数字');
      return;
    }
    if (!/[\W_]/.test(newPassword)) {
      setError('密码需包含特殊字符');
      return;
    }
    if (/\s/.test(newPassword)) {
      setError('密码不能包含空格');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('两次输入的密码不一致');
      return;
    }

    setError('');
    setLoading(true);

    try {
      await adminResetPassword(email, otp, newPassword);
      setStep('success');
    } catch (err) {
      setError(extractErrorMessage(err) || '密码重置失败，请稍后重试');
    } finally {
      setLoading(false);
    }
  };

  const handleResendCode = () => {
    if (countdown > 0) return;
    handleSendCode();
  };

  const subtitle = step === 'email' ? '找回密码' : step === 'otp' ? '验证身份' : step === 'reset' ? '设置新密码' : '重置成功';

  const renderEmailStep = () => (
    <Box component="form" onSubmit={(e: React.FormEvent) => { e.preventDefault(); handleSendCode(); }}>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3, textAlign: 'center' }}>
        输入您注册时使用的邮箱地址，我们将向您发送验证码
      </Typography>
      <TextField
        fullWidth
        label="邮箱地址"
        type="email"
        value={email}
        onChange={(e) => { setEmail(e.target.value); setError(''); }}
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
            发送中...
          </Box>
        ) : (
          '发送验证码'
        )}
      </Button>
    </Box>
  );

  const renderOtpStep = () => (
    <Box component="form" onSubmit={(e: React.FormEvent) => { e.preventDefault(); handleVerifyOtp(); }}>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3, textAlign: 'center' }}>
        验证码已发送至 <strong>{email}</strong>
      </Typography>
      <TextField
        fullWidth
        label="验证码"
        value={otp}
        onChange={(e) => { setOtp(e.target.value.replace(/\D/g, '').slice(0, 6)); setError(''); }}
        margin="normal"
        required
        autoFocus
        placeholder="请输入6位验证码"
        slotProps={{
          input: {
            startAdornment: (
              <InputAdornment position="start">
                <MarkEmailRead sx={{ color: isDark ? 'rgba(148, 163, 184, 0.4)' : 'rgba(71, 85, 105, 0.5)', fontSize: 20 }} />
              </InputAdornment>
            ),
          },
        }}
        sx={textFieldSx(theme, isDark)}
      />
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 1 }}>
        <Link
          component="button"
          type="button"
          variant="body2"
          onClick={handleResendCode}
          disabled={countdown > 0 || loading}
          sx={{
            color: countdown > 0 ? 'text.disabled' : '#0ea5e9',
            cursor: countdown > 0 ? 'default' : 'pointer',
            textDecoration: 'none',
            '&:hover': { textDecoration: countdown > 0 ? 'none' : 'underline' },
          }}
        >
          {countdown > 0 ? `${countdown}秒后重新发送` : '重新发送验证码'}
        </Link>
      </Box>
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
            验证中...
          </Box>
        ) : (
          '验证'
        )}
      </Button>
    </Box>
  );

  const renderResetStep = () => (
    <Box component="form" onSubmit={(e: React.FormEvent) => { e.preventDefault(); handleResetPassword(); }}>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3, textAlign: 'center' }}>
        请设置您的新密码
      </Typography>
      <TextField
        fullWidth
        label="新密码"
        type={showPassword ? 'text' : 'password'}
        value={newPassword}
        onChange={(e) => { setNewPassword(e.target.value); setError(''); }}
        margin="normal"
        required
        autoFocus
        helperText="8-16位，需包含大小写字母、数字和特殊字符"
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
        label="确认新密码"
        type={showPassword ? 'text' : 'password'}
        value={confirmPassword}
        onChange={(e) => { setConfirmPassword(e.target.value); setError(''); }}
        margin="normal"
        required
        slotProps={{
          input: {
            startAdornment: (
              <InputAdornment position="start">
                <LockOutlined sx={{ color: isDark ? 'rgba(148, 163, 184, 0.4)' : 'rgba(71, 85, 105, 0.5)', fontSize: 20 }} />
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
            重置中...
          </Box>
        ) : (
          '重置密码'
        )}
      </Button>
    </Box>
  );

  const renderSuccessStep = () => (
    <Box sx={{ textAlign: 'center', py: 2 }}>
      <CheckCircleOutlined
        sx={{ fontSize: 64, color: 'success.main', mb: 2 }}
      />
      <Typography variant="h6" sx={{ mb: 1, fontWeight: 700 }}>
        密码重置成功
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 4 }}>
        您的密码已重置，请使用新密码登录管理后台
      </Typography>
      <Button
        component={RouterLink}
        to="/admin/login"
        fullWidth
        variant="contained"
        size="large"
        sx={submitButtonSx(false, theme, isDark)}
      >
        返回登录
      </Button>
    </Box>
  );

  return (
    <>
    <AuthLayout
      subtitle={subtitle}
      isDark={isDark}
      footer={
        step !== 'success' && (
          <Box sx={{ textAlign: 'center', mt: 2, pt: 2, borderTop: '1px solid', borderColor: 'divider' }}>
            <Typography variant="body2" sx={{ color: 'text.secondary', fontSize: '0.85rem' }}>
              想起密码了？{' '}
              <Link
                component={RouterLink}
                to="/admin/login"
                sx={{
                  color: '#0ea5e9',
                  fontWeight: 600,
                  textDecoration: 'none',
                  '&:hover': { textDecoration: 'underline' },
                }}
              >
                返回登录
              </Link>
            </Typography>
          </Box>
        )
      }
    >
      {step !== 'success' && (
        <Stepper activeStep={activeStep} sx={{ mb: 4 }}>
          {steps.map((label) => (
            <Step key={label}>
              <StepLabel>{label}</StepLabel>
            </Step>
          ))}
        </Stepper>
      )}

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

      {infoMsg && (
        <Alert
          severity="success"
          sx={{
            mb: 3,
            borderRadius: 2,
            animation: 'fadeInUp 0.3s ease-out',
            '& .MuiAlert-icon': { alignItems: 'center' },
          }}
        >
          {infoMsg}
        </Alert>
      )}

      {step === 'email' && renderEmailStep()}
      {step === 'otp' && renderOtpStep()}
      {step === 'reset' && renderResetStep()}
      {step === 'success' && renderSuccessStep()}
    </AuthLayout>
    <ThemeToggle isDark={isDark} onToggle={toggleMode} />
    </>
  );
}