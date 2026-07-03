import { useEffect, useState } from 'react';
import {
  Box, Typography, Card, CardContent, Switch, FormControlLabel,
  TextField, Slider, Button, CircularProgress, Alert, Grid, Divider,
  InputAdornment, MenuItem, Chip,
} from '@mui/material';
import {
  SmartToy, Save, ToggleOn, Tune, GppMaybe, Api, Visibility, VisibilityOff,
  LinkRounded, CheckCircleOutlined, ErrorOutlined, CloudSync,
} from '@mui/icons-material';
import { getAIConfig, updateAIConfig, testAIConnection, type AIConfig, type TestConnectionResult } from '../api/aiApi';
import { useSnackbar } from '../hooks/useSnackbar';

const defaultConfig: AIConfig = {
  ai_provider: 'deepseek',
  ai_base_url: 'https://api.deepseek.com',
  ai_api_key: '',
  ai_model_name: '',
  ai_temperature: '0.7',
  ai_max_tokens: '2048',
  ai_summary_enabled: 'true',
  ai_search_enabled: 'true',
  ai_assistant_enabled: 'true',
  ai_auto_tag_enabled: 'true',
  ai_daily_limit_per_user: '100',
  ai_content_review_enabled: 'true',
};

const providerPresets: Record<string, { baseUrl: string; models: string[] }> = {
  deepseek: {
    baseUrl: 'https://api.deepseek.com',
    models: ['deepseek-chat', 'deepseek-reasoner', 'deepseek-coder'],
  },
  openai: {
    baseUrl: 'https://api.openai.com',
    models: ['gpt-4o', 'gpt-4o-mini', 'gpt-4-turbo', 'gpt-3.5-turbo'],
  },
  qwen: {
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode',
    models: ['qwen-turbo', 'qwen-plus', 'qwen-max', 'qwen-long'],
  },
  zhipu: {
    baseUrl: 'https://open.bigmodel.cn/api/paas',
    models: ['glm-4-flash', 'glm-4', 'glm-4-plus'],
  },
  moonshot: {
    baseUrl: 'https://api.moonshot.cn',
    models: ['moonshot-v1-8k', 'moonshot-v1-32k', 'moonshot-v1-128k'],
  },
  custom: {
    baseUrl: '',
    models: [],
  },
};

const temperatureMarks = [
  { value: 0, label: '精确' },
  { value: 1, label: '平衡' },
  { value: 2, label: '创意' },
];

export default function AIConfig() {
  const [config, setConfig] = useState<AIConfig>({ ...defaultConfig });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<TestConnectionResult | null>(null);
  const { show: showSnackbar } = useSnackbar();

  useEffect(() => {
    const loadConfig = async () => {
      try {
        const res = await getAIConfig();
        setConfig(res.data || { ...defaultConfig });
      } catch (err: any) {
        showSnackbar(err.userMessage || '加载AI配置失败', 'error');
      } finally {
        setLoading(false);
      }
    };
    loadConfig();
  }, []);

  const handleSwitchChange = (key: keyof AIConfig) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setConfig(prev => ({ ...prev, [key]: e.target.checked ? 'true' : 'false' }));
  };

  const handleFieldChange = (key: keyof AIConfig) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setConfig(prev => ({ ...prev, [key]: e.target.value }));
  };

  const handleTemperatureChange = (_: Event, value: number | number[]) => {
    setConfig(prev => ({ ...prev, ai_temperature: String(value) }));
  };

  const handleProviderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const provider = e.target.value;
    const preset = providerPresets[provider];
    setConfig(prev => ({
      ...prev,
      ai_provider: provider,
      ai_base_url: preset?.baseUrl || prev.ai_base_url,
    }));
    setTestResult(null);
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await testAIConnection();
      setTestResult(res.data);
    } catch (err: any) {
      setTestResult({
        success: false,
        message: err.userMessage || '测试请求失败，请检查网络连接',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateAIConfig(config as unknown as Record<string, string>);
      showSnackbar('AI配置已保存并立即生效', 'success');
    } catch (err: any) {
      showSnackbar(err.userMessage || '保存AI配置失败', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', mt: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ p: 3, maxWidth: 900, mx: 'auto' }}>
      {/* 页面标题 */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
        <SmartToy sx={{ color: 'primary.main' }} />
        <Typography variant="h5" sx={{ fontWeight: 700 }}>AI功能配置中心</Typography>
      </Box>

      <Alert severity="info" sx={{ mb: 3, borderRadius: 2 }}>
        修改配置后立即生效，无需重启服务。仅超级管理员可修改。
      </Alert>

      {/* API 连接配置 */}
      <Card variant="outlined" sx={{ mb: 3, boxShadow: 'none' }}>
        <CardContent>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
            <CloudSync sx={{ color: 'primary.main' }} />
            <Typography variant="subtitle1" sx={{ fontWeight: 700, color: 'primary.main' }}>
              API 连接配置
            </Typography>
          </Box>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            配置 AI 服务提供商的连接信息，包括 API 地址和密钥
          </Typography>
          <Divider sx={{ mb: 2 }} />
          <Grid container spacing={3}>
            {/* 服务商选择 */}
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                select
                size="small"
                label="AI 服务商"
                value={config.ai_provider}
                onChange={handleProviderChange}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              >
                <MenuItem value="deepseek">DeepSeek</MenuItem>
                <MenuItem value="openai">OpenAI</MenuItem>
                <MenuItem value="qwen">通义千问 (阿里云)</MenuItem>
                <MenuItem value="zhipu">智谱 AI (GLM)</MenuItem>
                <MenuItem value="moonshot">Moonshot (Kimi)</MenuItem>
                <MenuItem value="custom">自定义</MenuItem>
              </TextField>
            </Grid>

            {/* 模型名称（联动预设） */}
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                size="small"
                label="模型名称"
                value={config.ai_model_name}
                onChange={handleFieldChange('ai_model_name')}
                placeholder="例如: deepseek-chat, gpt-4o"
                slotProps={{
                  input: {
                    endAdornment: providerPresets[config.ai_provider]?.models?.length ? (
                      <InputAdornment position="end">
                        <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap', maxWidth: 200 }}>
                          {providerPresets[config.ai_provider].models.slice(0, 2).map(m => (
                            <Chip
                              key={m}
                              label={m}
                              size="small"
                              variant="outlined"
                              onClick={() => setConfig(prev => ({ ...prev, ai_model_name: m }))}
                              sx={{ cursor: 'pointer', fontSize: '0.7rem', height: 22 }}
                            />
                          ))}
                        </Box>
                      </InputAdornment>
                    ) : undefined,
                  },
                }}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              />
            </Grid>

            {/* API Base URL */}
            <Grid size={{ xs: 12 }}>
              <TextField
                fullWidth
                size="small"
                label="API Base URL"
                value={config.ai_base_url}
                onChange={handleFieldChange('ai_base_url')}
                placeholder="例如: https://api.deepseek.com"
                slotProps={{
                  input: {
                    startAdornment: (
                      <InputAdornment position="start">
                        <LinkRounded fontSize="small" sx={{ color: 'text.secondary' }} />
                      </InputAdornment>
                    ),
                  },
                }}
                helperText="API 请求的基础地址，需要包含协议（https://）"
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              />
            </Grid>

            {/* API Key */}
            <Grid size={{ xs: 12 }}>
              <TextField
                fullWidth
                size="small"
                label="API Key"
                type={showApiKey ? 'text' : 'password'}
                value={config.ai_api_key}
                onChange={handleFieldChange('ai_api_key')}
                placeholder="sk-xxxxxxxxxxxxxxxxxxxxxxxx"
                slotProps={{
                  input: {
                    startAdornment: (
                      <InputAdornment position="start">
                        <Api fontSize="small" sx={{ color: 'text.secondary' }} />
                      </InputAdornment>
                    ),
                    endAdornment: (
                      <InputAdornment position="end">
                        <Button
                          size="small"
                          onClick={() => setShowApiKey(prev => !prev)}
                          sx={{ minWidth: 'auto', p: 0.5, color: 'text.secondary' }}
                        >
                          {showApiKey ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}
                        </Button>
                      </InputAdornment>
                    ),
                  },
                }}
                helperText="AI 服务商提供的 API 密钥，请妥善保管，不要泄露给他人"
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              />
            </Grid>

            {/* 测试连接 */}
            <Grid size={{ xs: 12 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Button
                  variant="outlined"
                  size="medium"
                  startIcon={testing ? <CircularProgress size={18} /> : <Api />}
                  onClick={handleTestConnection}
                  disabled={testing || !config.ai_api_key || !config.ai_base_url}
                  sx={{ borderRadius: 2, px: 3 }}
                >
                  {testing ? '测试中...' : '测试连接'}
                </Button>

                {testResult && (
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    {testResult.success ? (
                      <CheckCircleOutlined sx={{ color: 'success.main', fontSize: 20 }} />
                    ) : (
                      <ErrorOutlined sx={{ color: 'error.main', fontSize: 20 }} />
                    )}
                    <Typography
                      variant="body2"
                      sx={{ color: testResult.success ? 'success.main' : 'error.main', fontWeight: 500 }}
                    >
                      {testResult.message}
                    </Typography>
                  </Box>
                )}
              </Box>
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      {/* 功能开关 */}
      <Card variant="outlined" sx={{ mb: 3, boxShadow: 'none' }}>
        <CardContent>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
            <ToggleOn sx={{ color: 'primary.main' }} />
            <Typography variant="subtitle1" sx={{ fontWeight: 700, color: 'primary.main' }}>
              功能开关
            </Typography>
          </Box>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            控制AI功能的启用与关闭
          </Typography>
          <Divider sx={{ mb: 2 }} />
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <FormControlLabel
                control={
                  <Switch
                    checked={config.ai_summary_enabled === 'true'}
                    onChange={handleSwitchChange('ai_summary_enabled')}
                    color="primary"
                  />
                }
                label="智能摘要"
              />
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', ml: 5.8, mt: -0.5 }}>
                自动为笔记生成内容摘要
              </Typography>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <FormControlLabel
                control={
                  <Switch
                    checked={config.ai_search_enabled === 'true'}
                    onChange={handleSwitchChange('ai_search_enabled')}
                    color="primary"
                  />
                }
                label="语义搜索"
              />
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', ml: 5.8, mt: -0.5 }}>
                基于语义理解的智能搜索
              </Typography>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <FormControlLabel
                control={
                  <Switch
                    checked={config.ai_assistant_enabled === 'true'}
                    onChange={handleSwitchChange('ai_assistant_enabled')}
                    color="primary"
                  />
                }
                label="AI写作助手"
              />
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', ml: 5.8, mt: -0.5 }}>
                辅助用户撰写和优化笔记内容
              </Typography>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <FormControlLabel
                control={
                  <Switch
                    checked={config.ai_auto_tag_enabled === 'true'}
                    onChange={handleSwitchChange('ai_auto_tag_enabled')}
                    color="primary"
                  />
                }
                label="自动标签推荐"
              />
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', ml: 5.8, mt: -0.5 }}>
                根据笔记内容自动推荐标签
              </Typography>
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      {/* 模型参数 */}
      <Card variant="outlined" sx={{ mb: 3, boxShadow: 'none' }}>
        <CardContent>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
            <Tune sx={{ color: 'primary.main' }} />
            <Typography variant="subtitle1" sx={{ fontWeight: 700, color: 'primary.main' }}>
              模型参数
            </Typography>
          </Box>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            配置AI模型的核心参数
          </Typography>
          <Divider sx={{ mb: 2 }} />
          <Grid container spacing={3}>
            <Grid size={{ xs: 12 }}>
              <Typography variant="body2" sx={{ fontWeight: 600, mb: 1 }}>
                Temperature（温度）
              </Typography>
              <Slider
                value={parseFloat(config.ai_temperature) || 0.7}
                onChange={handleTemperatureChange}
                min={0}
                max={2}
                step={0.1}
                marks={temperatureMarks}
                valueLabelDisplay="auto"
                valueLabelFormat={(v) => v.toFixed(1)}
              />
              <Typography variant="caption" color="text.secondary">
                较低值使输出更精确稳定，较高值使输出更具创意多样性
              </Typography>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                size="small"
                label="最大Token数"
                type="number"
                value={config.ai_max_tokens}
                onChange={handleFieldChange('ai_max_tokens')}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                fullWidth
                size="small"
                label="每用户每日限额"
                type="number"
                value={config.ai_daily_limit_per_user}
                onChange={handleFieldChange('ai_daily_limit_per_user')}
                slotProps={{
                  input: {
                    endAdornment: <InputAdornment position="end">次/天</InputAdornment>,
                  },
                }}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              />
            </Grid>
          </Grid>
        </CardContent>
      </Card>

      {/* 审核设置 */}
      <Card variant="outlined" sx={{ mb: 3, boxShadow: 'none' }}>
        <CardContent>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
            <GppMaybe sx={{ color: 'primary.main' }} />
            <Typography variant="subtitle1" sx={{ fontWeight: 700, color: 'primary.main' }}>
              审核设置
            </Typography>
          </Box>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            配置AI内容审核相关功能
          </Typography>
          <Divider sx={{ mb: 2 }} />
          <FormControlLabel
            control={
              <Switch
                checked={config.ai_content_review_enabled === 'true'}
                onChange={handleSwitchChange('ai_content_review_enabled')}
                color="primary"
              />
            }
            label="AI内容审核"
          />
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', ml: 5.8, mt: -0.5 }}>
            自动审核笔记内容，识别违规或不当信息
          </Typography>
        </CardContent>
      </Card>

      {/* 保存按钮 */}
      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mt: 2 }}>
        <Button
          variant="contained"
          size="large"
          startIcon={saving ? <CircularProgress size={20} color="inherit" /> : <Save />}
          onClick={handleSave}
          disabled={saving}
          sx={{ borderRadius: 2, px: 4 }}
        >
          {saving ? '保存中...' : '保存配置'}
        </Button>
      </Box>
    </Box>
  );
}
