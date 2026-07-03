import { useState, useEffect, useRef } from 'react';
import {
  Typography, Paper, Box, TextField, Button, CircularProgress, Alert, Divider,
  Grid, Card, Avatar, Stack, IconButton, Chip, Dialog, DialogTitle,
  DialogContent, DialogActions, InputAdornment, Tooltip, LinearProgress
} from '@mui/material';
import {
  Person as PersonIcon, Edit as EditIcon, Save as SaveIcon, Cancel as CancelIcon,
  PhotoCamera as PhotoCameraIcon, Lock as LockIcon, Visibility, VisibilityOff,
  Email as EmailIcon, Badge as BadgeIcon, AdminPanelSettings as AdminPanelSettingsIcon,
  CheckCircle as CheckCircleIcon, Security as SecurityIcon, AccountCircle as AccountCircleIcon
} from '@mui/icons-material';
import { useAppSelector, useAppDispatch } from '../redux/store';
import { setCredentials } from '../redux/authSlice';
import { useSnackbar } from '../hooks/useSnackbar';
import { ROLE_LABEL_MAP, ROLE_COLOR_MAP } from '../utils/constants';
import { useI18n } from '../contexts/I18nContext';
import { useTheme } from '@mui/material/styles';
import adminApi from '../api/adminApi';
import { getAvatarUrl } from '../utils/avatarUtils';

interface ProfileFormData {
  fullName: string;
  email: string;
}

interface PasswordFormData {
  oldPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export default function Profile() {
  const { user } = useAppSelector((state) => state.auth);
  const dispatch = useAppDispatch();
  const theme = useTheme();
  const { t } = useI18n();
  const { show: showSnackbar } = useSnackbar();

  // 个人信息表单状态
  const [profileData, setProfileData] = useState<ProfileFormData>({
    fullName: '',
    email: ''
  });
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);

  // 密码表单状态
  const [passwordData, setPasswordData] = useState<PasswordFormData>({
    oldPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [showOldPassword, setShowOldPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordDialogOpen, setPasswordDialogOpen] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  // 头像上传状态
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [avatarProgress, setAvatarProgress] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // 初始化表单数据
  useEffect(() => {
    if (user) {
      setProfileData({
        fullName: user.fullName || '',
        email: user.email || ''
      });
    }
  }, [user]);

  // 处理个人信息编辑
  const handleEditProfile = () => {
    setIsEditingProfile(true);
    setProfileError(null);
  };

  const handleCancelEdit = () => {
    setIsEditingProfile(false);
    setProfileError(null);
    if (user) {
      setProfileData({
        fullName: user.fullName || '',
        email: user.email || ''
      });
    }
  };

  const handleSaveProfile = async () => {
    if (!profileData.fullName.trim()) {
      setProfileError(t.profile.usernameRequired);
      return;
    }
    if (!profileData.email.trim()) {
      setProfileError(t.profile.emailRequired);
      return;
    }

    setProfileLoading(true);
    setProfileError(null);

    try {
      const response = await adminApi.put('/auth/profile', {
        fullName: profileData.fullName,
        email: profileData.email
      });
      
      setIsEditingProfile(false);
      showSnackbar(t.profile.profileUpdateSuccess, 'success');
      // 使用后端返回的更新后用户信息（response.data.object 为 UserResponseDto）
      const updatedUser = response.data?.object;
      if (user) {
        dispatch(setCredentials({
          ...user,
          fullName: updatedUser?.fullName || profileData.fullName,
          email: updatedUser?.email || user.email,
          profilePicture: updatedUser?.profilePicture ?? user.profilePicture
        }));
      }
    } catch (error: any) {
      const message = error.response?.data?.message || t.profile.profileUpdateFailed;
      setProfileError(message);
    } finally {
      setProfileLoading(false);
    }
  };

  // 处理密码修改
  const handleOpenPasswordDialog = () => {
    setPasswordDialogOpen(true);
    setPasswordError(null);
    setPasswordData({ oldPassword: '', newPassword: '', confirmPassword: '' });
  };

  const handleClosePasswordDialog = () => {
    setPasswordDialogOpen(false);
    setPasswordError(null);
  };

  const handleChangePassword = async () => {
    if (!passwordData.oldPassword) {
      setPasswordError(t.profile.oldPasswordRequired);
      return;
    }
    if (!passwordData.newPassword) {
      setPasswordError(t.profile.newPasswordRequired);
      return;
    }
    if (passwordData.newPassword.length < 6) {
      setPasswordError(t.profile.passwordTooShort);
      return;
    }
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setPasswordError(t.profile.passwordMismatch);
      return;
    }
    if (passwordData.oldPassword === passwordData.newPassword) {
      setPasswordError(t.profile.passwordSameAsOld);
      return;
    }

    setPasswordLoading(true);
    setPasswordError(null);

    try {
      await adminApi.put('/auth/change-password', {
        oldPassword: passwordData.oldPassword,
        newPassword: passwordData.newPassword
      });
      setPasswordDialogOpen(false);
      showSnackbar(t.profile.passwordChangeSuccess, 'success');
    } catch (error: any) {
      const message = error.response?.data?.message || t.profile.passwordChangeFailed;
      setPasswordError(message);
    } finally {
      setPasswordLoading(false);
    }
  };

  // 处理头像上传
  const handleAvatarClick = () => {
    fileInputRef.current?.click();
  };

  const handleAvatarChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showSnackbar(t.profile.avatarTypeLimit, 'error');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      showSnackbar(t.profile.avatarSizeLimit, 'error');
      return;
    }

    setAvatarUploading(true);
    setAvatarProgress(0);

    try {
      const formData = new FormData();
      formData.append('avatar', file);

      const response = await adminApi.post('/auth/avatar', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: (progressEvent) => {
          const percent = Math.round((progressEvent.loaded * 100) / (progressEvent.total || 1));
          setAvatarProgress(percent);
        }
      });

      showSnackbar(t.profile.profileUpdateSuccess, 'success');
      // 直接使用上传响应中的用户信息更新头像，避免额外的请求
      // 后端返回 { statusCode, message, object: UserResponseDto }
      const updatedUser = response.data?.object;
      if (updatedUser && user) {
        dispatch(setCredentials({
          ...user,
          fullName: updatedUser.fullName || user.fullName,
          email: updatedUser.email || user.email,
          profilePicture: updatedUser.profilePicture
        }));
      }
    } catch (error: any) {
      const message = error.response?.data?.message || '头像上传失败，请重试';
      showSnackbar(message, 'error');
    } finally {
      setAvatarUploading(false);
      setAvatarProgress(0);
    }
  };

  if (!user) {
    return <Box sx={{ display: 'flex', justifyContent: 'center', mt: 8 }}><CircularProgress /></Box>;
  }

  return (
    <Box>
      {/* 页面标题 */}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3, flexWrap: 'wrap', gap: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <AccountCircleIcon sx={{ color: 'primary.main' }} />
          <Typography variant="h5" sx={{ fontWeight: 700 }}>{t.profile.title}</Typography>
        </Box>
      </Box>

      {/* 头像与概览卡片 */}
      <Paper variant="outlined" elevation={0} sx={{ p: 0, mb: 3, overflow: 'hidden' }}>
        {/* 渐变头部 */}
        <Box sx={{
          background: `linear-gradient(135deg, ${theme.palette.primary.main} 0%, ${theme.palette.primary.dark} 100%)`,
          height: 120,
          position: 'relative'
        }} />
        
        {/* 头像与信息 */}
        <Box sx={{ px: 3, pb: 3, pt: 0, position: 'relative' }}>
          <Box sx={{
            position: 'absolute',
            top: -48,
            left: 24,
            display: 'flex',
            alignItems: 'flex-end',
            gap: 2
          }}>
            <Box sx={{ position: 'relative' }}>
              <Avatar
                src={getAvatarUrl(user.profilePicture)}
                sx={{
                  width: 96,
                  height: 96,
                  bgcolor: theme.palette.common.white,
                  color: theme.palette.primary.main,
                  fontSize: 40,
                  fontWeight: 700,
                  border: `4px solid ${theme.palette.background.paper}`,
                  boxShadow: theme.shadows[3]
                }}
              >
                {user.fullName?.[0] || 'A'}
              </Avatar>
              
              <Tooltip title={t.profile.changeAvatar}>
                <IconButton
                  onClick={handleAvatarClick}
                  disabled={avatarUploading}
                  size="small"
                  sx={{
                    position: 'absolute',
                    bottom: 2,
                    right: 2,
                    bgcolor: theme.palette.background.paper,
                    border: `2px solid ${theme.palette.divider}`,
                    '&:hover': { bgcolor: 'grey.100' }
                  }}
                >
                  {avatarUploading ? (
                    <CircularProgress size={18} />
                  ) : (
                    <PhotoCameraIcon fontSize="small" />
                  )}
                </IconButton>
              </Tooltip>
              
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleAvatarChange}
                accept="image/*"
                style={{ display: 'none' }}
              />
            </Box>
          </Box>

          {/* 右侧信息 */}
          <Box sx={{ pt: 7, pl: '120px' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 0.5 }}>
              <Typography variant="h6" sx={{ fontWeight: 700 }}>
                {user.fullName || '管理员'}
              </Typography>
              <Chip
                label={ROLE_LABEL_MAP[String(user.role)] ?? user.role ?? ''}
                color={ROLE_COLOR_MAP[String(user.role)] ?? 'default'}
                size="small"
                variant="outlined"
              />
            </Box>
            <Typography variant="body2" color="text.secondary">
              {user.email || '未设置邮箱'}
            </Typography>
          </Box>
        </Box>

        {avatarUploading && (
          <LinearProgress variant="determinate" value={avatarProgress} sx={{ height: 2 }} />
        )}
      </Paper>

      {/* 基本信息 */}
      <Paper variant="outlined" elevation={0} sx={{ p: 3, mb: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.5 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <PersonIcon fontSize="small" color="primary" />
            <Typography variant="subtitle1" sx={{ fontWeight: 700, color: 'primary.main' }}>
              {t.profile.basicInfo}
            </Typography>
          </Box>
          {!isEditingProfile ? (
            <Button
              variant="outlined"
              startIcon={<EditIcon />}
              onClick={handleEditProfile}
              sx={{ borderRadius: 2 }}
            >
              {t.profile.edit}
            </Button>
          ) : (
            <Stack direction="row" spacing={1}>
              <Button
                variant="outlined"
                startIcon={<CancelIcon />}
                onClick={handleCancelEdit}
                disabled={profileLoading}
                sx={{ borderRadius: 2 }}
              >
                {t.profile.cancel}
              </Button>
              <Button
                variant="contained"
                startIcon={profileLoading ? <CircularProgress size={18} color="inherit" /> : <SaveIcon />}
                onClick={handleSaveProfile}
                disabled={profileLoading}
                sx={{ borderRadius: 2 }}
              >
                {t.profile.save}
              </Button>
            </Stack>
          )}
        </Box>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          管理您的账号基本信息
        </Typography>
        <Divider sx={{ mb: 3 }} />

        {profileError && (
          <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }} aria-live="polite">
            {profileError}
          </Alert>
        )}

        <Grid container spacing={3}>
          <Grid size={{ xs: 12, md: 6 }}>
            <Card variant="outlined" sx={{ p: 2, height: '100%', boxShadow: 'none', borderColor: 'grey.200' }}>
              <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, mb: 1.5 }}>
                <Box sx={{ mt: 0.25, color: 'text.secondary', display: 'flex' }}>
                  <PersonIcon fontSize="small" />
                </Box>
                <Box sx={{ flex: 1 }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>{t.profile.username}</Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25 }}>
                    您在系统中显示的名称
                  </Typography>
                </Box>
              </Box>
              <TextField
                fullWidth
                size="small"
                value={profileData.fullName}
                onChange={(e) => setProfileData({ ...profileData, fullName: e.target.value })}
                disabled={!isEditingProfile || profileLoading}
                placeholder="请输入用户名"
              />
            </Card>
          </Grid>

          <Grid size={{ xs: 12, md: 6 }}>
            <Card variant="outlined" sx={{ p: 2, height: '100%', boxShadow: 'none', borderColor: 'grey.200' }}>
              <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, mb: 1.5 }}>
                <Box sx={{ mt: 0.25, color: 'text.secondary', display: 'flex' }}>
                  <EmailIcon fontSize="small" />
                </Box>
                <Box sx={{ flex: 1 }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>{t.profile.email}</Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25 }}>
                    用于接收系统通知和找回密码
                  </Typography>
                </Box>
              </Box>
              <TextField
                fullWidth
                size="small"
                value={profileData.email}
                onChange={(e) => setProfileData({ ...profileData, email: e.target.value })}
                disabled={!isEditingProfile || profileLoading}
                placeholder="请输入邮箱地址"
              />
            </Card>
          </Grid>

          <Grid size={{ xs: 12, md: 6 }}>
            <Card variant="outlined" sx={{ p: 2, height: '100%', boxShadow: 'none', borderColor: 'grey.200' }}>
              <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, mb: 1.5 }}>
                <Box sx={{ mt: 0.25, color: 'text.secondary', display: 'flex' }}>
                  <BadgeIcon fontSize="small" />
                </Box>
                <Box sx={{ flex: 1 }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>{t.profile.userId}</Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25 }}>
                    系统自动生成的唯一标识
                  </Typography>
                </Box>
              </Box>
              <TextField
                fullWidth
                size="small"
                value={user.id}
                disabled
                slotProps={{ input: { sx: { bgcolor: 'grey.50' } } }}
              />
            </Card>
          </Grid>

          <Grid size={{ xs: 12, md: 6 }}>
            <Card variant="outlined" sx={{ p: 2, height: '100%', boxShadow: 'none', borderColor: 'grey.200' }}>
              <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, mb: 1.5 }}>
                <Box sx={{ mt: 0.25, color: 'text.secondary', display: 'flex' }}>
                  <AdminPanelSettingsIcon fontSize="small" />
                </Box>
                <Box sx={{ flex: 1 }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>{t.profile.role}</Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25 }}>
                    您在系统中的权限角色
                  </Typography>
                </Box>
              </Box>
              <TextField
                fullWidth
                size="small"
                value={ROLE_LABEL_MAP[String(user.role)] ?? user.role ?? ''}
                disabled
                slotProps={{ input: { sx: { bgcolor: 'grey.50' } } }}
              />
            </Card>
          </Grid>
        </Grid>
      </Paper>

      {/* 安全设置 */}
      <Paper variant="outlined" elevation={0} sx={{ p: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
          <SecurityIcon fontSize="small" color="primary" />
          <Typography variant="subtitle1" sx={{ fontWeight: 700, color: 'primary.main' }}>
            {t.profile.securityTips}
          </Typography>
        </Box>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          保护您的账号安全
        </Typography>
        <Divider sx={{ mb: 3 }} />

        <Stack spacing={2}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <CheckCircleIcon color="success" fontSize="small" />
            <Typography variant="body2">{t.profile.tip1}</Typography>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <CheckCircleIcon color="success" fontSize="small" />
            <Typography variant="body2">{t.profile.tip2}</Typography>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <CheckCircleIcon color="success" fontSize="small" />
            <Typography variant="body2">{t.profile.tip3}</Typography>
          </Box>

          <Box sx={{ pt: 1 }}>
            <Button
              variant="outlined"
              startIcon={<LockIcon />}
              onClick={handleOpenPasswordDialog}
              sx={{ borderRadius: 2 }}
            >
              {t.profile.changePassword}
            </Button>
          </Box>
        </Stack>
      </Paper>

      {/* 修改密码对话框 */}
      <Dialog
        open={passwordDialogOpen}
        onClose={handleClosePasswordDialog}
        maxWidth="sm"
        fullWidth
        slotProps={{ paper: { sx: { borderRadius: 2 } } }}
      >
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1, fontWeight: 700 }}>
          <LockIcon color="primary" />
          {t.profile.changePassword}
        </DialogTitle>
        
        <DialogContent>
          {passwordError && (
            <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }} aria-live="polite">
              {passwordError}
            </Alert>
          )}

          <Stack spacing={2.5} sx={{ mt: 1 }}>
            <TextField
              fullWidth
              type={showOldPassword ? 'text' : 'password'}
              label={t.profile.oldPassword}
              value={passwordData.oldPassword}
              onChange={(e) => setPasswordData({ ...passwordData, oldPassword: e.target.value })}
              disabled={passwordLoading}
              slotProps={{
                input: {
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        onClick={() => setShowOldPassword(!showOldPassword)}
                        edge="end"
                        aria-label={showOldPassword ? '隐藏密码' : '显示密码'}
                      >
                        {showOldPassword ? <VisibilityOff /> : <Visibility />}
                      </IconButton>
                    </InputAdornment>
                  )
                }
              }}
            />

            <TextField
              fullWidth
              type={showNewPassword ? 'text' : 'password'}
              label={t.profile.newPassword}
              value={passwordData.newPassword}
              onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
              disabled={passwordLoading}
              helperText={t.profile.passwordHint}
              slotProps={{
                input: {
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        onClick={() => setShowNewPassword(!showNewPassword)}
                        edge="end"
                        aria-label={showNewPassword ? '隐藏密码' : '显示密码'}
                      >
                        {showNewPassword ? <VisibilityOff /> : <Visibility />}
                      </IconButton>
                    </InputAdornment>
                  )
                }
              }}
            />

            <TextField
              fullWidth
              type={showConfirmPassword ? 'text' : 'password'}
              label={t.profile.confirmPassword}
              value={passwordData.confirmPassword}
              onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
              disabled={passwordLoading}
              error={passwordData.confirmPassword !== '' && passwordData.newPassword !== passwordData.confirmPassword}
              helperText={
                passwordData.confirmPassword !== '' && passwordData.newPassword !== passwordData.confirmPassword
                  ? t.profile.passwordMismatch
                  : ''
              }
              slotProps={{
                input: {
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        edge="end"
                        aria-label={showConfirmPassword ? '隐藏密码' : '显示密码'}
                      >
                        {showConfirmPassword ? <VisibilityOff /> : <Visibility />}
                      </IconButton>
                    </InputAdornment>
                  )
                }
              }}
            />
          </Stack>
        </DialogContent>

        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button
            onClick={handleClosePasswordDialog}
            disabled={passwordLoading}
            sx={{ borderRadius: 2 }}
          >
            {t.profile.cancel}
          </Button>
          <Button
            variant="contained"
            onClick={handleChangePassword}
            disabled={passwordLoading}
            startIcon={passwordLoading ? <CircularProgress size={18} color="inherit" /> : <LockIcon />}
            sx={{ borderRadius: 2 }}
          >
            {t.profile.changePassword}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
