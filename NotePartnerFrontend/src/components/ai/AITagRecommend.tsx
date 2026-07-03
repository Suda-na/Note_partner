import React, { useState } from 'react';
import { Box, Button, Chip, CircularProgress, Typography, Collapse, Alert } from '@mui/material';
import { AutoAwesome, LocalOffer, ExpandLess, ExpandMore } from '@mui/icons-material';
import { useRecommendTagsMutation, useGetPublicAIConfigQuery } from '../../api/aiApi';
import { useToast } from '../../contexts/ToastContext';

interface Props {
  content: string;
  existingLabels?: string[];
  onTagSelect?: (tag: string) => void;
}

const AITagRecommend: React.FC<Props> = ({ content, existingLabels = [], onTagSelect }) => {
  const [tags, setTags] = useState<string[]>([]);
  const [expanded, setExpanded] = useState(false);
  const [parseError, setParseError] = useState('');
  const [recommend, { isLoading }] = useRecommendTagsMutation();
  const { showToast } = useToast();
  const { data: aiConfig, isLoading: configLoading, isError: configError } = useGetPublicAIConfigQuery();

  // 配置加载中或加载失败时，不渲染组件
  if (configLoading || configError) {
    return null;
  }

  // 配置加载成功但功能被禁用时，不渲染组件
  if (aiConfig && !aiConfig.ai_auto_tag_enabled) {
    return null;
  }

  const aiNotReady = aiConfig && !aiConfig.ai_ready;

  const handleRecommend = async () => {
    if (!content || content.trim().length < 10) {
      showToast('笔记内容太短，无法推荐标签', 'warning');
      return;
    }
    setParseError('');
    try {
      const res = await recommend({ content, existingLabels: existingLabels.join(',') }).unwrap();
      // 尝试解析JSON数组，容错处理
      let parsed: unknown;
      try {
        parsed = JSON.parse(res.data);
      } catch {
        // AI可能返回非标准JSON，尝试提取数组部分
        const match = res.data.match(/\[[\s\S]*?\]/);
        if (match) {
          parsed = JSON.parse(match[0]);
        } else {
          setParseError('AI返回格式异常，请重试');
          return;
        }
      }
      if (Array.isArray(parsed)) {
        const tagList = parsed.filter((t): t is string => typeof t === 'string' && t.trim() !== '');
        if (tagList.length === 0) {
          setParseError('未生成有效标签，请重试');
        } else {
          setTags(tagList);
        }
      } else {
        setParseError('AI返回格式异常，请重试');
      }
    } catch {
      showToast('标签推荐失败，请稍后重试', 'error');
    }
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
          <Typography variant="subtitle2" fontWeight={600}>AI标签推荐</Typography>
        </Box>
        {expanded ? <ExpandLess /> : <ExpandMore />}
      </Box>

      <Collapse in={expanded}>
        <Box sx={{ p: 2 }}>
          <Button
            size="small"
            variant="outlined"
            startIcon={isLoading ? <CircularProgress size={14} /> : <AutoAwesome />}
            onClick={handleRecommend}
            disabled={isLoading || !content || aiNotReady}
          >
            {isLoading ? '分析中...' : 'AI推荐标签'}
          </Button>

          {aiNotReady && (
            <Alert severity="warning" sx={{ mt: 1, py: 0 }}>
              AI 服务未就绪：管理后台配置未生效，或 AI 服务无法连通管理后台。请检查 Nacos/服务注册状态，也可在 AI 服务环境变量中设置 AI_API_KEY、AI_BASE_URL、AI_MODEL_NAME。
            </Alert>
          )}

          {parseError && (
            <Alert severity="warning" sx={{ mt: 1, py: 0 }} onClose={() => setParseError('')}>
              {parseError}
            </Alert>
          )}

          {tags.length > 0 && (
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 1 }}>
              {tags.map((tag, i) => {
                const isExisting = existingLabels.includes(tag);
                return (
                  <Chip
                    key={i}
                    label={tag}
                    size="small"
                    icon={<LocalOffer />}
                    color={isExisting ? 'default' : 'primary'}
                    variant={isExisting ? 'outlined' : 'filled'}
                    onClick={() => onTagSelect?.(tag)}
                    sx={{ cursor: 'pointer' }}
                  />
                );
              })}
            </Box>
          )}
        </Box>
      </Collapse>
    </Box>
  );
};

export default AITagRecommend;
