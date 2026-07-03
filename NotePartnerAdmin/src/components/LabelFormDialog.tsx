import { useState, useEffect, useCallback, useRef } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions,
  Button, TextField, FormControl, InputLabel, Select, MenuItem,
  Box, Typography, CircularProgress, alpha, useTheme,
  Chip, Paper, InputAdornment, IconButton
} from '@mui/material';
import { Label as LabelIcon, Star, StarBorder, Search, Close } from '@mui/icons-material';
import { getUsers, type AdminUser } from '../api/usersApi';

interface UserOption {
  id: number;
  fullName: string;
  email?: string;
}

interface LabelFormDialogProps {
  open: boolean;
  mode: 'create' | 'edit';
  initialData?: {
    id?: number;
    name: string;
    isImportant: boolean;
    importance?: string;
    userId?: number;
    userName?: string;
  };
  onSubmit: (data: any) => Promise<void>;
  onCancel: () => void;
  loading?: boolean;
}

const importanceOptions = [
  { value: 'normal', label: '普通', color: 'default' },
  { value: 'important', label: '重要', color: 'warning' },
];

const USER_PAGE_SIZE = 10;

export default function LabelFormDialog({
  open, mode, initialData, onSubmit, onCancel, loading = false
}: LabelFormDialogProps) {
  const theme = useTheme();
  const [formData, setFormData] = useState({
    name: '',
    importance: 'normal',
    userId: null as number | null,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  // 用户搜索相关状态
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [userOptions, setUserOptions] = useState<UserOption[]>([]);
  const [userSearchLoading, setUserSearchLoading] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [visibleUserCount, setVisibleUserCount] = useState(USER_PAGE_SIZE);
  const [selectedUser, setSelectedUser] = useState<UserOption | null>(null);
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // 将 AdminUser 转换为 UserOption
  const toUserOption = (user: AdminUser): UserOption => ({
    id: user.id,
    fullName: user.fullName || user.username,
    email: user.email,
  });

  // 加载用户（空搜索加载全部，有搜索词按关键词过滤）
  useEffect(() => {
    if (!showDropdown) return;

    setUserSearchLoading(true);
    const params: Record<string, any> = { page: 0, size: 50 };
    if (debouncedQuery.trim()) {
      params.keyword = debouncedQuery.trim();
    }

    (async () => {
      try {
        const res = await getUsers(params);
        const data = res.data;
        setUserOptions((data.content || []).map(toUserOption));
        setVisibleUserCount(USER_PAGE_SIZE);
      } catch {
        setUserOptions([]);
      } finally {
        setUserSearchLoading(false);
      }
    })();
  }, [debouncedQuery, showDropdown]);

  // 输入变化时更新防抖查询
  const handleSearchInputChange = useCallback((value: string) => {
    setSearchQuery(value);
    setShowDropdown(true);
    if (searchTimerRef.current) {
      clearTimeout(searchTimerRef.current);
    }
    searchTimerRef.current = setTimeout(() => {
      setDebouncedQuery(value);
    }, 300);
  }, []);

  // 选择用户
  const handleSelectUser = useCallback((user: UserOption) => {
    setSelectedUser(user);
    setFormData(prev => ({ ...prev, userId: user.id }));
    setSearchQuery('');
    setShowDropdown(false);
  }, []);

  // 清除已选用户
  const handleClearUser = useCallback(() => {
    setSelectedUser(null);
    setFormData(prev => ({ ...prev, userId: null }));
  }, []);

  // 点击外部关闭下拉
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    };
    if (showDropdown) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showDropdown]);

  // 对话框关闭时清理搜索状态
  useEffect(() => {
    if (!open) {
      setUserOptions([]);
      setSearchQuery('');
      setDebouncedQuery('');
      setUserSearchLoading(false);
      setShowDropdown(false);
      setSelectedUser(null);
      setVisibleUserCount(USER_PAGE_SIZE);
      if (searchTimerRef.current) {
        clearTimeout(searchTimerRef.current);
      }
    }
  }, [open]);

  // 初始化表单数据
  useEffect(() => {
    if (open) {
      if (mode === 'edit' && initialData) {
        setFormData({
          name: initialData.name || '',
          importance: initialData.importance || (initialData.isImportant ? 'important' : 'normal'),
          userId: initialData.userId || null,
        });
        if (initialData.userId && initialData.userName) {
          setSelectedUser({ id: initialData.userId, fullName: initialData.userName });
        }
      } else {
        setFormData({
          name: '',
          importance: 'normal',
          userId: null,
        });
        setSelectedUser(null);
      }
      setErrors({});
      setSearchQuery('');
      setDebouncedQuery('');
      setUserOptions([]);
      setShowDropdown(false);
    }
  }, [open, mode, initialData]);

  // 表单验证
  const validate = useCallback(() => {
    const newErrors: Record<string, string> = {};

    if (!formData.name.trim()) {
      newErrors.name = '标签名称不能为空';
    } else if (formData.name.length > 50) {
      newErrors.name = '标签名称不能超过50个字符';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }, [formData]);

  // 处理输入变化
  const handleChange = (field: string, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  // 处理提交
  const handleSubmit = async () => {
    if (!validate()) return;

    const submitData: any = {
      name: formData.name.trim(),
      isImportant: formData.importance === 'important',
      importance: formData.importance,
    };

    if (mode === 'create' && formData.userId) {
      submitData.userId = formData.userId;
    }

    await onSubmit(submitData);
  };

  // 处理键盘事件
  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      handleSubmit();
    }
  };

  // 分页：可见用户
  const visibleUsers = userOptions.slice(0, visibleUserCount);
  const hasMoreUsers = visibleUserCount < userOptions.length;

  return (
    <Dialog
      open={open}
      onClose={loading ? undefined : onCancel}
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
      {/* 头部装饰条 */}
      <Box
        sx={{
          height: 4,
          background: `linear-gradient(90deg, ${theme.palette.primary.main}, ${theme.palette.primary.light})`,
        }}
      />

      <DialogTitle component="div" sx={{ pb: 1, pt: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Box
            sx={{
              width: 40,
              height: 40,
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: alpha(theme.palette.primary.main, 0.1),
            }}
          >
            <LabelIcon sx={{ color: theme.palette.primary.main }} />
          </Box>
          <Typography variant="h6" sx={{ fontWeight: 700 }}>
            {mode === 'create' ? '创建标签' : '编辑标签'}
          </Typography>
        </Box>
      </DialogTitle>

      <DialogContent sx={{ pt: 2 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, mt: 1 }}>
          {/* 标签名称 */}
          <TextField
            label="标签名称"
            value={formData.name}
            onChange={(e) => handleChange('name', e.target.value)}
            error={!!errors.name}
            helperText={errors.name || '必填，最多50个字符'}
            fullWidth
            required
            autoFocus
            onKeyDown={handleKeyDown}
            slotProps={{
              input: {
                startAdornment: (
                  <LabelIcon sx={{ color: 'action.active', mr: 1, fontSize: 20 }} />
                ),
              },
            }}
          />

          {/* 状态选择 */}
          <FormControl fullWidth>
            <InputLabel>状态</InputLabel>
            <Select
              value={formData.importance}
              label="状态"
              onChange={(e) => handleChange('importance', e.target.value)}
            >
              {importanceOptions.map((option) => (
                <MenuItem key={option.value} value={option.value}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    {option.value === 'normal' ? (
                      <StarBorder sx={{ fontSize: 18, color: 'text.secondary' }} />
                    ) : (
                      <Star sx={{ fontSize: 18, color: `${option.color}.main` }} />
                    )}
                    <Typography>{option.label}</Typography>
                    <Chip
                      label={option.label}
                      size="small"
                      color={option.color as any}
                      variant="outlined"
                      sx={{ ml: 'auto' }}
                    />
                  </Box>
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          {/* 关联用户（仅创建模式显示） */}
          {mode === 'create' && (
            <Box>
              {/* 已选用户展示 */}
              {selectedUser ? (
                <Paper
                  variant="outlined"
                  sx={{
                    p: 1.5,
                    borderRadius: 2,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1.5,
                  }}
                >
                  <Box
                    sx={{
                      width: 36,
                      height: 36,
                      borderRadius: '50%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: alpha(theme.palette.primary.main, 0.1),
                      color: theme.palette.primary.main,
                      fontSize: 16,
                      fontWeight: 700,
                      flexShrink: 0,
                    }}
                  >
                    {selectedUser.fullName?.charAt(0)?.toUpperCase() || '?'}
                  </Box>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
                      {selectedUser.fullName}
                    </Typography>
                    {selectedUser.email && (
                      <Typography variant="caption" color="text.secondary" noWrap>
                        {selectedUser.email}
                      </Typography>
                    )}
                  </Box>
                  <IconButton size="small" onClick={handleClearUser} sx={{ flexShrink: 0 }}>
                    <Close fontSize="small" />
                  </IconButton>
                </Paper>
              ) : (
                /* 搜索输入框 + 下拉列表 */
                <Box ref={dropdownRef} sx={{ position: 'relative' }}>
                  <TextField
                    label="关联用户"
                    placeholder="输入姓名或邮箱搜索..."
                    helperText="可选，留空则关联当前管理员"
                    fullWidth
                    value={searchQuery}
                    onChange={(e) => handleSearchInputChange(e.target.value)}
                    onFocus={() => setShowDropdown(true)}
                    slotProps={{
                      input: {
                        startAdornment: (
                          <InputAdornment position="start">
                            <Search sx={{ color: 'action.active', fontSize: 20 }} />
                          </InputAdornment>
                        ),
                        endAdornment: searchQuery ? (
                          <InputAdornment position="end">
                            <IconButton
                              size="small"
                              onClick={() => { setSearchQuery(''); setDebouncedQuery(''); setUserOptions([]); }}
                            >
                              <Close fontSize="small" />
                            </IconButton>
                          </InputAdornment>
                        ) : null,
                      },
                    }}
                  />

                  {/* 下拉搜索结果 */}
                  {showDropdown && (
                    <Paper
                      sx={{
                        position: 'absolute',
                        top: '100%',
                        left: 0,
                        right: 0,
                        zIndex: 1300,
                        mt: 0.5,
                        maxHeight: 240,
                        overflowY: 'auto',
                        borderRadius: 2,
                        boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                        border: '1px solid',
                        borderColor: 'divider',
                      }}
                    >
                      {userSearchLoading ? (
                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 3, gap: 1 }}>
                          <CircularProgress size={18} />
                          <Typography variant="body2" color="text.secondary">搜索中...</Typography>
                        </Box>
                      ) : visibleUsers.length > 0 ? (
                        <>
                          {visibleUsers.map((user) => (
                            <Box
                              key={user.id}
                              onClick={() => handleSelectUser(user)}
                              sx={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 1.5,
                                px: 2,
                                py: 1.5,
                                cursor: 'pointer',
                                '&:hover': {
                                  backgroundColor: alpha(theme.palette.primary.main, 0.08),
                                },
                                '&:not(:last-child)': {
                                  borderBottom: '1px solid',
                                  borderColor: 'divider',
                                },
                              }}
                            >
                              <Box
                                sx={{
                                  width: 32,
                                  height: 32,
                                  borderRadius: '50%',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  backgroundColor: alpha(theme.palette.primary.main, 0.1),
                                  color: theme.palette.primary.main,
                                  fontSize: 14,
                                  fontWeight: 700,
                                  flexShrink: 0,
                                }}
                              >
                                {user.fullName?.charAt(0)?.toUpperCase() || '?'}
                              </Box>
                              <Box sx={{ flex: 1, minWidth: 0 }}>
                                <Typography variant="body2" sx={{ fontWeight: 500 }} noWrap>
                                  {user.fullName}
                                </Typography>
                                {user.email && (
                                  <Typography variant="caption" color="text.secondary" noWrap>
                                    {user.email}
                                  </Typography>
                                )}
                              </Box>
                            </Box>
                          ))}
                          {hasMoreUsers && (
                            <Box
                              onClick={() => setVisibleUserCount(prev => prev + USER_PAGE_SIZE)}
                              sx={{
                                py: 1.5,
                                textAlign: 'center',
                                cursor: 'pointer',
                                color: 'primary.main',
                                fontSize: 13,
                                fontWeight: 500,
                                '&:hover': {
                                  backgroundColor: alpha(theme.palette.primary.main, 0.04),
                                },
                              }}
                            >
                              加载更多
                            </Box>
                          )}
                        </>
                      ) : (
                        <Box sx={{ py: 3, textAlign: 'center' }}>
                          <Typography variant="body2" color="text.secondary">
                            {debouncedQuery.trim() ? `没有找到匹配 "${debouncedQuery.trim()}" 的用户` : '暂无用户数据'}
                          </Typography>
                        </Box>
                      )}
                    </Paper>
                  )}
                </Box>
              )}
            </Box>
          )}
        </Box>
      </DialogContent>

      <DialogActions sx={{ px: 3, pb: 3, pt: 2, gap: 1 }}>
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
          取消
        </Button>
        <Button
          onClick={handleSubmit}
          variant="contained"
          disabled={loading}
          sx={{
            borderRadius: 2,
            px: 3,
            py: 1,
            textTransform: 'none',
            fontWeight: 600,
            minWidth: 100,
            '&:hover': {
              boxShadow: `0 4px 12px ${alpha(theme.palette.primary.main, 0.4)}`,
            },
          }}
        >
          {loading ? (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <CircularProgress size={18} color="inherit" />
              <span>处理中...</span>
            </Box>
          ) : (
            mode === 'create' ? '创建' : '保存'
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
