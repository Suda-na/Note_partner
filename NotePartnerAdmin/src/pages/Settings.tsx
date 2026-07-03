import { useEffect, useState, useRef } from 'react';
import {
  Typography, Paper, Box, TextField, MenuItem, Button, CircularProgress, Alert, Divider,
  Grid, Card, Stack, InputAdornment, Chip, LinearProgress, Dialog, DialogTitle,
  DialogContent, DialogActions, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  IconButton, Collapse, Switch, FormControlLabel
} from '@mui/material';
import {
  Save, Settings as SettingsIcon, Language, HowToReg, Note, CloudUpload, Timer, RestartAlt,
  Backup, Restore, Info, Email, Storage, Refresh, HealthAndSafety, CheckCircle, Warning,
  Error as ErrorIcon, ExpandMore, ExpandLess, Delete, Download, Upload, Send, Memory,
  Computer
} from '@mui/icons-material';
import {
  getConfigs, updateConfig, batchUpdateConfigs, backupConfigs, restoreConfigs, previewRestore,
  getSystemInfo, getSystemHealth, getEmailConfig, updateEmailConfig, sendTestEmail,
  getCacheStats, clearCache, clearAllCache
} from '../api/configApi';
import { useAdminAuth } from '../hooks/useAdminAuth';
import { useSnackbar } from '../hooks/useSnackbar';

const defaultConfigs: Record<string, string> = {
  site_name: 'NotePartner',
  site_description: '协作式笔记管理系统',
  allow_registration: 'true',
  require_approval: 'false',
  max_notes_per_user: '1000',
  max_upload_size: '10485760',
  session_timeout: '36000',
};

const configItems = [
  {
    key: 'site_name',
    label: '站点名称',
    type: 'text',
    group: '基本设置',
    icon: <Language fontSize="small" />,
    description: '设置网站的显示名称，将显示在浏览器标题栏和页面头部',
  },
  {
    key: 'site_description',
    label: '站点描述',
    type: 'text',
    group: '基本设置',
    icon: <Language fontSize="small" />,
    description: '网站的简短描述，用于 SEO 和页面展示',
  },
  {
    key: 'allow_registration',
    label: '允许注册',
    type: 'select',
    options: ['true', 'false'],
    group: '基本设置',
    icon: <HowToReg fontSize="small" />,
    description: '控制是否允许新用户注册账号，关闭后仅管理员可创建用户',
  },
  {
    key: 'require_approval',
    label: '注册审批',
    type: 'select',
    options: ['true', 'false'],
    group: '基本设置',
    icon: <HowToReg fontSize="small" />,
    description: '开启后新用户注册需要管理员审批才能登录',
  },
  {
    key: 'max_notes_per_user',
    label: '每用户最大笔记数',
    type: 'number',
    group: '限制设置',
    icon: <Note fontSize="small" />,
    description: '每个用户可创建的笔记数量上限，超出后将无法创建新笔记',
  },
  {
    key: 'max_upload_size',
    label: '最大上传文件大小',
    type: 'number',
    group: '限制设置',
    icon: <CloudUpload fontSize="small" />,
    description: '用户上传文件的最大字节数（如 10485760 = 10MB）',
  },
  {
    key: 'session_timeout',
    label: '会话超时时间',
    type: 'number',
    group: '限制设置',
    icon: <Timer fontSize="small" />,
    description: '用户会话的超时时间（秒），超时后需重新登录',
  },
];

export default function Settings() {
  const { isSuperAdmin } = useAdminAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // 基础配置状态
  const [configs, setConfigs] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { show: showSnackbar } = useSnackbar();
  
  // 系统信息状态
  const [systemInfo, setSystemInfo] = useState<any>(null);
  const [systemHealth, setSystemHealth] = useState<any>(null);
  const [loadingSystemInfo, setLoadingSystemInfo] = useState(false);
  const [loadingHealth, setLoadingHealth] = useState(false);
  
  // 邮件配置状态
  const [emailConfig, setEmailConfig] = useState<any>(null);
  const [loadingEmail, setLoadingEmail] = useState(false);
  const [savingEmail, setSavingEmail] = useState(false);
  const [testEmail, setTestEmail] = useState('');
  const [sendingTest, setSendingTest] = useState(false);
  
  // 缓存管理状态
  const [cacheStats, setCacheStats] = useState<any>(null);
  const [loadingCache, setLoadingCache] = useState(false);
  const [clearingCache, setClearingCache] = useState<string | null>(null);
  
  // 备份恢复状态
  const [backingUp, setBackingUp] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [restorePreview, setRestorePreview] = useState<any>(null);
  const [previewDialogOpen, setPreviewDialogOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  
  // 折叠状态
  const [expandedSections, setExpandedSections] = useState<Record<string, boolean>>({
    systemInfo: true,
    email: true,
    cache: true,
    backup: true,
  });

  const loadConfigs = async () => {
    try {
      const res = await getConfigs();
      setConfigs(res.data || {});
    } catch (err: any) {
      if (import.meta.env.DEV) {
        console.error('加载系统配置失败', err);
      }
      // 处理权限错误
      if (err.errorCode === 'PERMISSION_DENIED' || err.response?.status === 403) {
        showSnackbar('权限不足，无法访问系统设置', 'error');
      } else if (err.errorCode === 'AUTH_FAILED' || err.response?.status === 401) {
        showSnackbar('登录已过期，请重新登录', 'error');
      } else {
        showSnackbar(err.userMessage || '加载系统配置失败，请稍后重试', 'error');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (key: string) => {
    // 保存前校验
    const error = validateConfig(key, configs[key] || '');
    if (error) {
      setErrors((prev) => ({ ...prev, [key]: error }));
      showSnackbar(`验证失败: ${error}`, 'error');
      return;
    }

    setSaving(key);
    try {
      await updateConfig(key, configs[key]);
      showSnackbar(`配置 "${configItems.find(c => c.key === key)?.label || key}" 已保存`, 'success');
    } catch (err: any) {
      // 处理权限错误
      if (err.errorCode === 'PERMISSION_DENIED' || err.response?.status === 403) {
        showSnackbar('权限不足，只有超级管理员可以修改系统配置', 'error');
      } else if (err.errorCode === 'AUTH_FAILED' || err.response?.status === 401) {
        showSnackbar('登录已过期，请重新登录', 'error');
      } else {
        showSnackbar(err.userMessage || err.response?.data?.message || '保存失败，请检查后端服务是否正常', 'error');
      }
    } finally {
      setSaving(null);
    }
  };

  const handleSaveAll = async () => {
    // 先校验所有配置
    const newErrors: Record<string, string> = {};
    for (const item of configItems) {
      const error = validateConfig(item.key, configs[item.key] || '');
      if (error) {
        newErrors[item.key] = error;
      }
    }
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      showSnackbar('存在验证错误，请修正后再保存', 'error');
      return;
    }

    setSaving('all');
    try {
      const updates: Record<string, string> = {};
      for (const item of configItems) {
        updates[item.key] = configs[item.key] || defaultConfigs[item.key];
      }
      await batchUpdateConfigs(updates);
      showSnackbar('所有配置已保存', 'success');
    } catch (err: any) {
      showSnackbar(err.response?.data?.message || '保存失败，请检查后端服务是否正常', 'error');
    } finally {
      setSaving(null);
    }
  };

  const handleResetToDefault = () => {
    setConfigs({ ...defaultConfigs });
    setErrors({});
    showSnackbar('已恢复默认配置，请点击保存以生效', 'success');
  };

  const validateConfig = (key: string, value: string): string | null => {
    switch (key) {
      case 'site_name':
        if (!value.trim()) return '站点名称不能为空';
        if (value.length > 50) return '站点名称不能超过50个字符';
        return null;
      case 'site_description':
        if (value.length > 200) return '站点描述不能超过200个字符';
        return null;
      case 'allow_registration':
        if (!['true', 'false'].includes(value)) return '请选择有效的选项';
        return null;
      case 'require_approval':
        if (!['true', 'false'].includes(value)) return '请选择有效的选项';
        return null;
      case 'max_notes_per_user': {
        const num = Number(value);
        if (!Number.isFinite(num) || num < 1) return '必须为大于0的正整数';
        if (num > 99999) return '不能超过99999';
        return null;
      }
      case 'max_upload_size': {
        const num = Number(value);
        if (!Number.isFinite(num) || num < 1) return '必须为大于0的正整数';
        if (num > 104857600) return '不能超过104857600（100MB）';
        return null;
      }
      case 'session_timeout': {
        const num = Number(value);
        if (!Number.isFinite(num) || num < 60) return '不能小于60秒';
        if (num > 86400) return '不能超过86400秒（1天）';
        return null;
      }
      default:
        return null;
    }
  };

  const validateEmailConfig = (config: any): string | null => {
    if (!config) return '邮件配置不能为空';
    if (!config.smtpHost?.trim()) return 'SMTP服务器地址不能为空';
    if (!config.smtpPort || config.smtpPort < 1 || config.smtpPort > 65535) return 'SMTP端口必须在1-65535之间';
    if (!config.senderEmail?.trim()) return '发件人邮箱不能为空';
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(config.senderEmail)) return '请输入有效的发件人邮箱地址';
    // 密码可选：后端仅在提供非空密码时才更新
    return null;
  };

  const handleChange = (key: string, value: string) => {
    setConfigs((prev) => ({ ...prev, [key]: value }));
    // 实时校验
    const error = validateConfig(key, value);
    setErrors((prev) => {
      const next = { ...prev };
      if (error) {
        next[key] = error;
      } else {
        delete next[key];
      }
      return next;
    });
  };

  // ==================== 系统信息相关函数 ====================

  const loadSystemInfo = async () => {
    setLoadingSystemInfo(true);
    try {
      const res = await getSystemInfo();
      setSystemInfo(res.data);
    } catch (err: any) {
      showSnackbar('加载系统信息失败: ' + (err.userMessage || err.message), 'error');
    } finally {
      setLoadingSystemInfo(false);
    }
  };

  const loadSystemHealth = async () => {
    setLoadingHealth(true);
    try {
      const res = await getSystemHealth();
      setSystemHealth(res.data);
    } catch (err: any) {
      showSnackbar('系统健康检查失败: ' + (err.userMessage || err.message), 'error');
    } finally {
      setLoadingHealth(false);
    }
  };

  // ==================== 邮件配置相关函数 ====================

  const loadEmailConfig = async () => {
    setLoadingEmail(true);
    try {
      const res = await getEmailConfig();
      setEmailConfig(res.data);
    } catch (err: any) {
      const status = err.response?.status;
      if (status === 403) {
        showSnackbar('权限不足，无法加载邮件配置', 'warning');
      } else if (status === 404) {
        showSnackbar('邮件配置服务不可用', 'warning');
      } else {
        showSnackbar('加载邮件配置失败: ' + (err.userMessage || err.message), 'error');
      }
    } finally {
      setLoadingEmail(false);
    }
  };

  const handleSaveEmailConfig = async () => {
    const error = validateEmailConfig(emailConfig);
    if (error) {
      showSnackbar(`验证失败: ${error}`, 'error');
      return;
    }
    
    setSavingEmail(true);
    try {
      await updateEmailConfig(emailConfig);
      showSnackbar('邮件配置已保存', 'success');
    } catch (err: any) {
      showSnackbar('保存邮件配置失败: ' + (err.userMessage || err.message), 'error');
    } finally {
      setSavingEmail(false);
    }
  };

  const handleSendTestEmail = async () => {
    if (!testEmail) {
      showSnackbar('请输入测试邮箱地址', 'error');
      return;
    }
    setSendingTest(true);
    try {
      await sendTestEmail(testEmail);
      showSnackbar('测试邮件已发送', 'success');
    } catch (err: any) {
      showSnackbar('发送测试邮件失败: ' + (err.userMessage || err.message), 'error');
    } finally {
      setSendingTest(false);
    }
  };

  // ==================== 缓存管理相关函数 ====================

  const loadCacheStats = async () => {
    setLoadingCache(true);
    try {
      const res = await getCacheStats();
      setCacheStats(res.data);
    } catch (err: any) {
      showSnackbar('加载缓存统计失败: ' + (err.userMessage || err.message), 'error');
    } finally {
      setLoadingCache(false);
    }
  };

  const handleClearCache = async (type: string) => {
    setClearingCache(type);
    try {
      if (type === 'all') {
        await clearAllCache();
      } else {
        await clearCache(type);
      }
      showSnackbar('缓存清理成功', 'success');
      loadCacheStats(); // 刷新统计
    } catch (err: any) {
      showSnackbar('清理缓存失败: ' + (err.userMessage || err.message), 'error');
    } finally {
      setClearingCache(null);
    }
  };

  // ==================== 备份恢复相关函数 ====================

  const handleBackup = async () => {
    setBackingUp(true);
    try {
      const res = await backupConfigs();
      // 创建下载链接
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `config-backup-${new Date().toISOString().slice(0, 10)}.json`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      showSnackbar('配置备份成功', 'success');
    } catch (err: any) {
      showSnackbar('配置备份失败: ' + (err.userMessage || err.message), 'error');
    } finally {
      setBackingUp(false);
    }
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    
    // 验证文件类型
    const allowedTypes = ['application/json', 'text/plain'];
    if (!allowedTypes.includes(file.type) && !file.name.endsWith('.json') && !file.name.endsWith('.txt')) {
      showSnackbar('请选择JSON或TXT格式的配置文件', 'error');
      return;
    }
    
    // 验证文件大小（最大10MB）
    if (file.size > 10 * 1024 * 1024) {
      showSnackbar('文件大小不能超过10MB', 'error');
      return;
    }
    
    setSelectedFile(file);
    handlePreviewRestore(file);
  };

  const handlePreviewRestore = async (file: File) => {
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await previewRestore(formData);
      setRestorePreview(res.data);
      setPreviewDialogOpen(true);
    } catch (err: any) {
      showSnackbar('预览恢复配置失败: ' + (err.userMessage || err.message), 'error');
    }
  };

  const handleRestore = async () => {
    if (!selectedFile) return;
    setRestoring(true);
    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      await restoreConfigs(formData);
      showSnackbar('配置恢复成功', 'success');
      setPreviewDialogOpen(false);
      setSelectedFile(null);
      setRestorePreview(null);
      loadConfigs(); // 重新加载配置
    } catch (err: any) {
      showSnackbar('配置恢复失败: ' + (err.userMessage || err.message), 'error');
    } finally {
      setRestoring(false);
    }
  };

  // ==================== 折叠切换函数 ====================

  const toggleSection = (section: string) => {
    setExpandedSections(prev => ({
      ...prev,
      [section]: !prev[section],
    }));
  };

  // 初始化加载
  useEffect(() => {
    if (isSuperAdmin) {
      loadConfigs();
      loadSystemInfo();
      loadSystemHealth();
      loadEmailConfig();
      loadCacheStats();
    } else {
      setLoading(false);
    }
  }, [isSuperAdmin]);

  if (loading) {
    return <Box sx={{ display: 'flex', justifyContent: 'center', mt: 8 }}><CircularProgress /></Box>;
  }

  if (!isSuperAdmin) {
    return (
      <Box>
        <Typography variant="h5" sx={{ fontWeight: 700, mb: 3 }}>系统设置</Typography>
        <Alert severity="warning" sx={{ borderRadius: 2 }}>仅超级管理员可访问此页面</Alert>
      </Box>
    );
  }

  const groups = [...new Set(configItems.map(item => item.group))];

  return (
    <Box>
      {/* 页面标题 */}
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 3, flexWrap: 'wrap', gap: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <SettingsIcon sx={{ color: 'primary.main' }} />
          <Typography variant="h5" sx={{ fontWeight: 700 }}>系统设置</Typography>
        </Box>
        <Stack direction="row" spacing={1}>
          <Button
            variant="outlined"
            startIcon={<RestartAlt />}
            onClick={handleResetToDefault}
            sx={{ borderRadius: 2 }}
          >
            恢复默认
          </Button>
          <Button
            variant="contained"
            startIcon={<Save />}
            onClick={handleSaveAll}
            disabled={saving !== null}
            sx={{ borderRadius: 2 }}
          >
            保存全部
          </Button>
        </Stack>
      </Box>

      {/* 配置分组 */}
      {groups.map(group => (
        <Paper key={group} variant="outlined" elevation={0} sx={{ p: 3, mb: 3 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 0.5, color: 'primary.main' }}>{group}</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            {group === '基本设置' ? '网站的基本信息和功能开关' : '用户行为和系统资源的限制配置'}
          </Typography>
          <Divider sx={{ mb: 3 }} />

          <Grid container spacing={3}>
            {configItems.filter(item => item.group === group).map(item => (
              <Grid size={{ xs: 12, md: 6 }} key={item.key}>
                <Card variant="outlined" sx={{ p: 2, height: '100%', boxShadow: 'none', borderColor: 'grey.200' }}>
                  <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, mb: 1.5 }}>
                    <Box sx={{ mt: 0.25, color: 'text.secondary', display: 'flex' }}>{item.icon}</Box>
                    <Box sx={{ flex: 1 }}>
                      <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>{item.label}</Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25 }}>
                        {item.description}
                      </Typography>
                    </Box>
                  </Box>

                  <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                    {item.type === 'select' ? (
                      <TextField
                        select
                        fullWidth
                        size="small"
                        value={configs[item.key] || ''}
                        onChange={(e) => handleChange(item.key, e.target.value)}
                        error={!!errors[item.key]}
                        helperText={errors[item.key] || ''}
                        sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                      >
                        {item.options?.map((opt) => (
                          <MenuItem key={opt} value={opt}>{opt === 'true' ? '是' : '否'}</MenuItem>
                        ))}
                      </TextField>
                    ) : (
                      <TextField
                        fullWidth
                        size="small"
                        type={item.type}
                        value={configs[item.key] || ''}
                        onChange={(e) => handleChange(item.key, e.target.value)}
                        error={!!errors[item.key]}
                        helperText={errors[item.key] || ''}
                        slotProps={{
                          input: item.key === 'max_upload_size' ? {
                            endAdornment: <InputAdornment position="end">字节</InputAdornment>,
                          } : item.key === 'session_timeout' ? {
                            endAdornment: <InputAdornment position="end">秒</InputAdornment>,
                          } : undefined,
                        }}
                        sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                      />
                    )}
                    <Button
                      variant="contained"
                      size="small"
                      startIcon={<Save />}
                      onClick={() => handleSave(item.key)}
                      disabled={saving !== null}
                      sx={{ borderRadius: 2, minWidth: 80, flexShrink: 0 }}
                    >
                      {saving === item.key ? '保存中' : '保存'}
                    </Button>
                  </Box>
                </Card>
              </Grid>
            ))}
          </Grid>
        </Paper>
      ))}

      {/* 配置备份与恢复区域 */}
      <Paper variant="outlined" elevation={0} sx={{ p: 3, mb: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Backup sx={{ color: 'primary.main' }} />
            <Typography variant="subtitle1" sx={{ fontWeight: 700, color: 'primary.main' }}>
              配置备份与恢复
            </Typography>
          </Box>
          <IconButton onClick={() => toggleSection('backup')}>
            {expandedSections.backup ? <ExpandLess /> : <ExpandMore />}
          </IconButton>
        </Box>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          备份和恢复系统配置，确保数据安全
        </Typography>
        <Divider sx={{ mb: 3 }} />

        <Collapse in={expandedSections.backup}>
          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
            <Button
              variant="contained"
              startIcon={<Download />}
              onClick={handleBackup}
              disabled={backingUp}
              sx={{ borderRadius: 2 }}
            >
              {backingUp ? '备份中...' : '备份配置'}
            </Button>
            <Button
              variant="outlined"
              startIcon={<Upload />}
              onClick={() => fileInputRef.current?.click()}
              disabled={restoring}
              sx={{ borderRadius: 2 }}
            >
              恢复配置
            </Button>
            <input
              type="file"
              ref={fileInputRef}
              style={{ display: 'none' }}
              accept=".json"
              onChange={handleFileSelect}
            />
          </Box>
        </Collapse>
      </Paper>

      {/* 系统信息区域 */}
      <Paper variant="outlined" elevation={0} sx={{ p: 3, mb: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Info sx={{ color: 'primary.main' }} />
            <Typography variant="subtitle1" sx={{ fontWeight: 700, color: 'primary.main' }}>
              系统信息
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button
              variant="outlined"
              startIcon={<Refresh />}
              onClick={() => { loadSystemInfo(); loadSystemHealth(); }}
              disabled={loadingSystemInfo || loadingHealth}
              size="small"
              sx={{ borderRadius: 2 }}
            >
              刷新
            </Button>
            <IconButton onClick={() => toggleSection('systemInfo')}>
              {expandedSections.systemInfo ? <ExpandLess /> : <ExpandMore />}
            </IconButton>
          </Box>
        </Box>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          查看系统运行状态和资源使用情况
        </Typography>
        <Divider sx={{ mb: 3 }} />

        <Collapse in={expandedSections.systemInfo}>
          {loadingSystemInfo ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
              <CircularProgress />
            </Box>
          ) : systemInfo ? (
            <Grid container spacing={3}>
              <Grid size={{ xs: 12, md: 6 }}>
                <Card variant="outlined" sx={{ p: 2, height: '100%' }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Computer fontSize="small" /> 系统信息
                  </Typography>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="body2" color="text.secondary">版本</Typography>
                      <Typography variant="body2">{systemInfo.version}</Typography>
                    </Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="body2" color="text.secondary">运行时间</Typography>
                      <Typography variant="body2">{systemInfo.uptime}</Typography>
                    </Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="body2" color="text.secondary">Java版本</Typography>
                      <Typography variant="body2">{systemInfo.javaVersion}</Typography>
                    </Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="body2" color="text.secondary">操作系统</Typography>
                      <Typography variant="body2">{systemInfo.osName} {systemInfo.osVersion}</Typography>
                    </Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="body2" color="text.secondary">CPU核心数</Typography>
                      <Typography variant="body2">{systemInfo.availableProcessors}</Typography>
                    </Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="body2" color="text.secondary">数据库状态</Typography>
                      <Chip
                        label={systemInfo.databaseStatus}
                        size="small"
                        color={systemInfo.databaseStatus === '正常' ? 'success' : 'error'}
                      />
                    </Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="body2" color="text.secondary">缓存状态</Typography>
                      <Chip
                        label={systemInfo.cacheStatus}
                        size="small"
                        color={systemInfo.cacheStatus?.includes('正常') ? 'success' : 'error'}
                      />
                    </Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="body2" color="text.secondary">在线用户</Typography>
                      <Typography variant="body2">{systemInfo.onlineUsers}</Typography>
                    </Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="body2" color="text.secondary">服务器时间</Typography>
                      <Typography variant="body2">{systemInfo.serverTime}</Typography>
                    </Box>
                  </Box>
                </Card>
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <Card variant="outlined" sx={{ p: 2, height: '100%' }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Memory fontSize="small" /> 资源使用
                  </Typography>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <Box>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                        <Typography variant="body2" color="text.secondary">CPU使用率</Typography>
                        <Typography variant="body2">
                          {systemInfo.resourceUsage?.cpuUsage?.toFixed(1) || 'N/A'}%
                        </Typography>
                      </Box>
                      <LinearProgress
                        variant="determinate"
                        value={Math.max(0, Math.min(100, systemInfo.resourceUsage?.cpuUsage ?? 0))}
                        color={(systemInfo.resourceUsage?.cpuUsage ?? 0) > 80 ? 'error' : 'primary'}
                        sx={{ height: 8, borderRadius: 4 }}
                      />
                    </Box>
                    <Box>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                        <Typography variant="body2" color="text.secondary">内存使用率</Typography>
                        <Typography variant="body2">
                          {systemInfo.resourceUsage?.memoryUsage?.toFixed(1) || 'N/A'}%
                        </Typography>
                      </Box>
                      <LinearProgress
                        variant="determinate"
                        value={Math.max(0, Math.min(100, systemInfo.resourceUsage?.memoryUsage ?? 0))}
                        color={(systemInfo.resourceUsage?.memoryUsage ?? 0) > 80 ? 'error' : 'primary'}
                        sx={{ height: 8, borderRadius: 4 }}
                      />
                    </Box>
                    <Box>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                        <Typography variant="body2" color="text.secondary">磁盘使用率</Typography>
                        <Typography variant="body2">
                          {systemInfo.resourceUsage?.diskUsage?.toFixed(1) || 'N/A'}%
                        </Typography>
                      </Box>
                      <LinearProgress
                        variant="determinate"
                        value={Math.max(0, Math.min(100, systemInfo.resourceUsage?.diskUsage ?? 0))}
                        color={(systemInfo.resourceUsage?.diskUsage ?? 0) > 80 ? 'error' : 'primary'}
                        sx={{ height: 8, borderRadius: 4 }}
                      />
                    </Box>
                    <Box>
                      <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1 }}>内存详情</Typography>
                      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                          <Typography variant="body2" color="text.secondary">堆内存已用</Typography>
                          <Typography variant="body2">{systemInfo.memory?.heapUsed}</Typography>
                        </Box>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                          <Typography variant="body2" color="text.secondary">堆内存最大</Typography>
                          <Typography variant="body2">{systemInfo.memory?.heapMax}</Typography>
                        </Box>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                          <Typography variant="body2" color="text.secondary">堆内存已分配</Typography>
                          <Typography variant="body2">{systemInfo.memory?.heapCommitted}</Typography>
                        </Box>
                      </Box>
                    </Box>
                  </Box>
                </Card>
              </Grid>
              {systemHealth && (
                <Grid size={{ xs: 12 }}>
                  <Card variant="outlined" sx={{ p: 2 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                      <HealthAndSafety fontSize="small" /> 系统健康检查
                    </Typography>
                    <Grid container spacing={2}>
                      {Object.entries(systemHealth).filter(([key]) => key !== 'status' && key !== 'timestamp').map(([key, value]: [string, any]) => (
                        <Grid size={{ xs: 12, sm: 6, md: 3 }} key={key}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 1, borderRadius: 1, bgcolor: 'grey.50' }}>
                            {value.status === 'UP' ? (
                              <CheckCircle color="success" fontSize="small" />
                            ) : value.status === 'WARNING' ? (
                              <Warning color="warning" fontSize="small" />
                            ) : (
                              <ErrorIcon color="error" fontSize="small" />
                            )}
                            <Box>
                              <Typography variant="body2" sx={{ fontWeight: 600, textTransform: 'capitalize' }}>
                                {key}
                              </Typography>
                              <Typography variant="caption" color="text.secondary">
                                {value.details}
                              </Typography>
                            </Box>
                          </Box>
                        </Grid>
                      ))}
                    </Grid>
                  </Card>
                </Grid>
              )}
            </Grid>
          ) : (
            <Alert severity="info">无法加载系统信息</Alert>
          )}
        </Collapse>
      </Paper>

      {/* 邮件配置区域 */}
      <Paper variant="outlined" elevation={0} sx={{ p: 3, mb: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Email sx={{ color: 'primary.main' }} />
            <Typography variant="subtitle1" sx={{ fontWeight: 700, color: 'primary.main' }}>
              邮件配置
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button
              variant="outlined"
              startIcon={<Refresh />}
              onClick={loadEmailConfig}
              disabled={loadingEmail}
              size="small"
              sx={{ borderRadius: 2 }}
            >
              刷新
            </Button>
            <IconButton onClick={() => toggleSection('email')}>
              {expandedSections.email ? <ExpandLess /> : <ExpandMore />}
            </IconButton>
          </Box>
        </Box>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          配置邮件服务，用于发送系统通知
        </Typography>
        <Divider sx={{ mb: 3 }} />

        <Collapse in={expandedSections.email}>
          {loadingEmail ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
              <CircularProgress />
            </Box>
          ) : emailConfig ? (
            <Grid container spacing={3}>
              <Grid size={{ xs: 12, md: 6 }}>
                <Card variant="outlined" sx={{ p: 2, height: '100%' }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 2 }}>SMTP服务器配置</Typography>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <TextField
                      fullWidth
                      size="small"
                      label="SMTP服务器地址"
                      value={emailConfig.smtpHost || ''}
                      onChange={(e) => setEmailConfig((prev: any) => ({ ...prev, smtpHost: e.target.value }))}
                      sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                    />
                    <TextField
                      fullWidth
                      size="small"
                      label="SMTP端口"
                      type="number"
                      value={emailConfig.smtpPort || ''}
                      onChange={(e) => setEmailConfig((prev: any) => ({ ...prev, smtpPort: parseInt(e.target.value) }))}
                      sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                    />
                    <TextField
                      fullWidth
                      size="small"
                      label="发件人邮箱"
                      value={emailConfig.senderEmail || ''}
                      onChange={(e) => setEmailConfig((prev: any) => ({ ...prev, senderEmail: e.target.value }))}
                      sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                    />
                    <TextField
                      fullWidth
                      size="small"
                      label="邮箱密码/授权码"
                      type="password"
                      value={emailConfig.senderPassword || ''}
                      onChange={(e) => setEmailConfig((prev: any) => ({ ...prev, senderPassword: e.target.value }))}
                      sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                    />
                    <Box sx={{ display: 'flex', gap: 2 }}>
                      <FormControlLabel
                        control={
                          <Switch
                            checked={emailConfig.useSsl || false}
                            onChange={(e) => setEmailConfig((prev: any) => ({ ...prev, useSsl: e.target.checked }))}
                          />
                        }
                        label="使用SSL"
                      />
                      <FormControlLabel
                        control={
                          <Switch
                            checked={emailConfig.useTls || false}
                            onChange={(e) => setEmailConfig((prev: any) => ({ ...prev, useTls: e.target.checked }))}
                          />
                        }
                        label="使用TLS"
                      />
                    </Box>
                  </Box>
                </Card>
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <Card variant="outlined" sx={{ p: 2, height: '100%' }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 2 }}>测试邮件</Typography>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <TextField
                      fullWidth
                      size="small"
                      label="测试邮箱地址"
                      value={testEmail}
                      onChange={(e) => setTestEmail(e.target.value)}
                      placeholder="输入邮箱地址接收测试邮件"
                      sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                    />
                    <Button
                      variant="contained"
                      startIcon={<Send />}
                      onClick={handleSendTestEmail}
                      disabled={sendingTest || !testEmail}
                      sx={{ borderRadius: 2 }}
                    >
                      {sendingTest ? '发送中...' : '发送测试邮件'}
                    </Button>
                    <Button
                      variant="outlined"
                      startIcon={<Save />}
                      onClick={handleSaveEmailConfig}
                      disabled={savingEmail}
                      sx={{ borderRadius: 2 }}
                    >
                      {savingEmail ? '保存中...' : '保存邮件配置'}
                    </Button>
                  </Box>
                </Card>
              </Grid>
            </Grid>
          ) : (
            <Alert severity="info">无法加载邮件配置</Alert>
          )}
        </Collapse>
      </Paper>

      {/* 缓存管理区域 */}
      <Paper variant="outlined" elevation={0} sx={{ p: 3, mb: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Storage sx={{ color: 'primary.main' }} />
            <Typography variant="subtitle1" sx={{ fontWeight: 700, color: 'primary.main' }}>
              缓存管理
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button
              variant="outlined"
              startIcon={<Refresh />}
              onClick={loadCacheStats}
              disabled={loadingCache}
              size="small"
              sx={{ borderRadius: 2 }}
            >
              刷新
            </Button>
            <IconButton onClick={() => toggleSection('cache')}>
              {expandedSections.cache ? <ExpandLess /> : <ExpandMore />}
            </IconButton>
          </Box>
        </Box>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          查看缓存统计信息，清理系统缓存
        </Typography>
        <Divider sx={{ mb: 3 }} />

        <Collapse in={expandedSections.cache}>
          {loadingCache ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
              <CircularProgress />
            </Box>
          ) : cacheStats ? (
            <Grid container spacing={3}>
              <Grid size={{ xs: 12, md: 6 }}>
                <Card variant="outlined" sx={{ p: 2, height: '100%' }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 2 }}>缓存统计</Typography>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="body2" color="text.secondary">缓存区域数量</Typography>
                      <Typography variant="body2">{cacheStats.totalCaches}</Typography>
                    </Box>
                    {cacheStats.redis && (
                      <>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                          <Typography variant="body2" color="text.secondary">Redis内存使用</Typography>
                          <Typography variant="body2">{cacheStats.redis.usedMemory}</Typography>
                        </Box>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                          <Typography variant="body2" color="text.secondary">连接客户端数</Typography>
                          <Typography variant="body2">{cacheStats.redis.connectedClients}</Typography>
                        </Box>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                          <Typography variant="body2" color="text.secondary">运行时间</Typography>
                          <Typography variant="body2">{cacheStats.redis.uptime}</Typography>
                        </Box>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                          <Typography variant="body2" color="text.secondary">命中率</Typography>
                          <Typography variant="body2">{cacheStats.redis.hitRate}</Typography>
                        </Box>
                      </>
                    )}
                  </Box>
                </Card>
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <Card variant="outlined" sx={{ p: 2, height: '100%' }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 2 }}>缓存清理</Typography>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <Button
                      variant="outlined"
                      startIcon={<Delete />}
                      onClick={() => handleClearCache('user')}
                      disabled={clearingCache === 'user'}
                      sx={{ borderRadius: 2 }}
                    >
                      {clearingCache === 'user' ? '清理中...' : '清理用户缓存'}
                    </Button>
                    <Button
                      variant="outlined"
                      startIcon={<Delete />}
                      onClick={() => handleClearCache('data')}
                      disabled={clearingCache === 'data'}
                      sx={{ borderRadius: 2 }}
                    >
                      {clearingCache === 'data' ? '清理中...' : '清理数据查询缓存'}
                    </Button>
                    <Button
                      variant="outlined"
                      startIcon={<Delete />}
                      onClick={() => handleClearCache('config')}
                      disabled={clearingCache === 'config'}
                      sx={{ borderRadius: 2 }}
                    >
                      {clearingCache === 'config' ? '清理中...' : '清理配置缓存'}
                    </Button>
                    <Button
                      variant="contained"
                      color="error"
                      startIcon={<Delete />}
                      onClick={() => handleClearCache('all')}
                      disabled={clearingCache === 'all'}
                      sx={{ borderRadius: 2 }}
                    >
                      {clearingCache === 'all' ? '清理中...' : '清理全部缓存'}
                    </Button>
                  </Box>
                </Card>
              </Grid>
              {cacheStats.caches && cacheStats.caches.length > 0 && (
                <Grid size={{ xs: 12 }}>
                  <Card variant="outlined" sx={{ p: 2 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 2 }}>缓存区域详情</Typography>
                    <TableContainer>
                      <Table size="small">
                        <TableHead>
                          <TableRow>
                            <TableCell>缓存名称</TableCell>
                            <TableCell>类型</TableCell>
                            <TableCell>键数量</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {cacheStats.caches.map((cache: any, index: number) => (
                            <TableRow key={index}>
                              <TableCell>{cache.name}</TableCell>
                              <TableCell>{cache.type}</TableCell>
                              <TableCell>{cache.keyCount}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  </Card>
                </Grid>
              )}
            </Grid>
          ) : (
            <Alert severity="info">无法加载缓存统计</Alert>
          )}
        </Collapse>
      </Paper>

      {/* 恢复配置预览对话框 */}
      <Dialog
        open={previewDialogOpen}
        onClose={() => setPreviewDialogOpen(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Restore color="primary" />
          恢复配置预览
        </DialogTitle>
        <DialogContent>
          {restorePreview && (
            <Box>
              <Box sx={{ mb: 2 }}>
                <Typography variant="body2" color="text.secondary">
                  备份版本: {restorePreview.backupVersion}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  备份时间: {restorePreview.backupTime}
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  将修改 {restorePreview.totalChanges} 个配置项
                </Typography>
              </Box>
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>配置项</TableCell>
                      <TableCell>当前值</TableCell>
                      <TableCell>备份值</TableCell>
                      <TableCell>操作</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {restorePreview.differences?.map((diff: any, index: number) => (
                      <TableRow key={index} sx={{
                        bgcolor: diff.action !== 'UNCHANGED' ? 'action.hover' : 'inherit',
                      }}>
                        <TableCell>{diff.key}</TableCell>
                        <TableCell>{diff.currentValue || '-'}</TableCell>
                        <TableCell>{diff.backupValue || '-'}</TableCell>
                        <TableCell>
                          <Chip
                            label={diff.description}
                            size="small"
                            color={
                              diff.action === 'ADD' ? 'success' :
                              diff.action === 'DELETE' ? 'error' :
                              diff.action === 'UPDATE' ? 'warning' : 'default'
                            }
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPreviewDialogOpen(false)}>取消</Button>
          <Button
            onClick={handleRestore}
            variant="contained"
            disabled={restoring}
            startIcon={restoring ? <CircularProgress size={20} /> : <Restore />}
          >
            {restoring ? '恢复中...' : '确认恢复'}
          </Button>
        </DialogActions>
      </Dialog>

    </Box>
  );
}
