import React, { useState } from 'react';
import { Box, Button, Typography, CircularProgress, IconButton, Tooltip, Collapse, Alert } from '@mui/material';
import { AutoAwesome, ContentCopy, Refresh, ExpandMore, ExpandLess, Check } from '@mui/icons-material';
import { useGenerateSummaryMutation, useGetPublicAIConfigQuery } from '../../api/aiApi';
import { useToast } from '../../contexts/ToastContext';

interface AISummaryProps {
  content: string;
  /** 点击"应用到笔记"时的回调 */
  onApply?: (summary: string) => void;
}

const AISummary: React.FC<AISummaryProps> = ({ content, onApply }) => {
  const [summary, setSummary] = useState('');
  const [expanded, setExpanded] = useState(false);
  const [copied, setCopied] = useState(false);
  const [generate, { isLoading }] = useGenerateSummaryMutation();
  const { showToast } = useToast();
  const { data: aiConfig, isLoading: configLoading, isError: configError } = useGetPublicAIConfigQuery();

  // 配置加载中或加载失败时，不渲染组件
  if (configLoading || configError) {
    return null;
  }

  // 配置加载成功但功能被禁用时，不渲染组件
  if (aiConfig && !aiConfig.ai_summary_enabled) {
    return null;
  }

  const aiNotReady = aiConfig && !aiConfig.ai_ready;

  const handleGenerate = async () => {
    if (!content || content.trim().length < 20) {
      showToast('笔记内容太短（至少20个字符）', 'warning');
      return;
    }
    try {
      const res = await generate({ content, maxLength: 300 }).unwrap();
      setSummary(res.data);
      showToast('摘要生成成功', 'success');
    } catch {
      showToast('AI服务暂时不可用，请稍后重试', 'error');
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(summary);
    setCopied(true);
    showToast('已复制到剪贴板', 'success');
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, overflow: 'hidden', mt: 2 }}>
      {/* 标题栏 */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          px: 2,
          py: 1,
          bgcolor: 'grey.50',
          cursor: 'pointer',
          userSelect: 'none',
        }}
        onClick={() => setExpanded(!expanded)}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <AutoAwesome sx={{ color: 'primary.main', fontSize: 20 }} />
          <Typography variant="subtitle2" fontWeight={600}>AI智能摘要</Typography>
        </Box>
        {expanded ? <ExpandLess /> : <ExpandMore />}
      </Box>

      <Collapse in={expanded}>
        <Box sx={{ p: 2 }}>
          {/* 生成按钮 */}
          <Button
            variant="contained"
            size="small"
            startIcon={isLoading ? <CircularProgress size={16} color="inherit" /> : <AutoAwesome />}
            onClick={handleGenerate}
            disabled={isLoading || !content || aiNotReady}
            sx={{ mb: 2 }}
          >
            {isLoading ? '生成中...' : '一键生成摘要'}
          </Button>

          {aiNotReady && (
            <Alert severity="warning" sx={{ mb: 2, py: 0 }}>
              AI 服务未就绪：管理后台配置未生效，或 AI 服务无法连通管理后台。请检查 Nacos/服务注册状态，也可在 AI 服务环境变量中设置 AI_API_KEY、AI_BASE_URL、AI_MODEL_NAME。
            </Alert>
          )}

          {/* 摘要结果 */}
          {summary && (
            <Box>
              <Typography
                variant="body2"
                sx={{
                  p: 1.5,
                  bgcolor: 'action.hover',
                  borderRadius: 1,
                  whiteSpace: 'pre-wrap',
                  lineHeight: 1.8,
                  maxHeight: '300px',
                  overflowY: 'auto',
                }}
              >
                {summary}
              </Typography>
              <Box sx={{ display: 'flex', gap: 1, mt: 1, justifyContent: 'flex-end' }}>
                <Tooltip title={copied ? '已复制' : '复制'}>
                  <IconButton size="small" onClick={handleCopy} color={copied ? 'success' : 'default'}>
                    {copied ? <Check fontSize="small" /> : <ContentCopy fontSize="small" />}
                  </IconButton>
                </Tooltip>
                <Tooltip title="重新生成">
                  <IconButton size="small" onClick={handleGenerate} disabled={isLoading}>
                    <Refresh fontSize="small" />
                  </IconButton>
                </Tooltip>
                {onApply && (
                  <Button size="small" variant="outlined" onClick={() => onApply(summary)}>
                    应用到笔记
                  </Button>
                )}
              </Box>
            </Box>
          )}
        </Box>
      </Collapse>
    </Box>
  );
};

export default AISummary;
