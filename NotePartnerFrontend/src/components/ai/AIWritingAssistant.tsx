import React, { useState } from 'react';
import {
  Box,
  Button,
  Typography,
  CircularProgress,
  Divider,
  IconButton,
  Tooltip,
  Menu,
  MenuItem,
  ListItemIcon,
  ListItemText,
  Collapse,
  Alert,
} from '@mui/material';
import {
  AutoAwesome,
  ContentCopy,
  Translate,
  ExpandMore,
  Compress,
  Edit,
  Spellcheck,
  ExpandLess,
  Check,
} from '@mui/icons-material';
import {
  usePolishContentMutation,
  useExpandContentMutation,
  useCondenseContentMutation,
  useTranslateContentMutation,
  useContinueWritingMutation,
  useGetPublicAIConfigQuery,
} from '../../api/aiApi';
import { useToast } from '../../contexts/ToastContext';

const LANG_OPTIONS = [
  { value: '英文', label: '英文' },
  { value: '日文', label: '日文' },
  { value: '韩文', label: '韩文' },
  { value: '法文', label: '法文' },
  { value: '德文', label: '德文' },
  { value: '西班牙文', label: '西班牙文' },
];

interface Props {
  content: string;
  onApply?: (result: string) => void;
}

const AIWritingAssistant: React.FC<Props> = ({ content, onApply }) => {
  const [result, setResult] = useState('');
  const [targetLang, setTargetLang] = useState('英文');
  const [expanded, setExpanded] = useState(false);
  const [langAnchorEl, setLangAnchorEl] = useState<HTMLElement | null>(null);
  const { showToast } = useToast();
  const { data: aiConfig, isLoading: configLoading, isError: configError } = useGetPublicAIConfigQuery();
  const [polish, { isLoading: polishLoading }] = usePolishContentMutation();
  const [expand, { isLoading: expandLoading }] = useExpandContentMutation();
  const [condense, { isLoading: condenseLoading }] = useCondenseContentMutation();
  const [translate, { isLoading: translateLoading }] = useTranslateContentMutation();
  const [continueWrite, { isLoading: continueLoading }] = useContinueWritingMutation();

  // 配置加载中或加载失败时，不渲染组件
  if (configLoading || configError) {
    return null;
  }

  // 配置加载成功但功能被禁用时，不渲染组件
  if (aiConfig && !aiConfig.ai_assistant_enabled) {
    return null;
  }

  const aiNotReady = aiConfig && !aiConfig.ai_ready;

  const isLoading = polishLoading || expandLoading || condenseLoading || translateLoading || continueLoading;

  const handleAction = async (action: () => Promise<{ success: boolean; data: string }>) => {
    if (!content || content.trim().length < 10) {
      showToast('内容太短，至少需要10个字符', 'warning');
      return;
    }
    try {
      const res = await action();
      setResult(res.data);
      showToast('操作成功', 'success');
    } catch {
      showToast('AI服务暂时不可用，请稍后重试', 'error');
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(result);
    showToast('已复制到剪贴板', 'success');
  };

  const actions = [
    { label: '润色', icon: <Spellcheck fontSize="small" />, fn: () => polish({ content }).unwrap() },
    { label: '扩写', icon: <ExpandMore fontSize="small" />, fn: () => expand({ content }).unwrap() },
    { label: '精简', icon: <Compress fontSize="small" />, fn: () => condense({ content }).unwrap() },
    { label: '续写', icon: <Edit fontSize="small" />, fn: () => continueWrite({ content }).unwrap() },
  ];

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
        }}
        onClick={() => setExpanded(!expanded)}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <AutoAwesome sx={{ color: 'primary.main', fontSize: 20 }} />
          <Typography variant="subtitle2" fontWeight={600}>AI写作助手</Typography>
        </Box>
        {expanded ? <ExpandLess /> : <ExpandMore />}
      </Box>

      <Collapse in={expanded}>
        <Box sx={{ p: 2 }}>
          {/* 操作按钮组 */}
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 2 }}>
            {actions.map((a) => (
              <Button
                key={a.label}
                variant="outlined"
                size="small"
                startIcon={a.icon}
                onClick={() => handleAction(a.fn)}
                disabled={isLoading || aiNotReady}
              >
                {a.label}
              </Button>
            ))}

            {/* 翻译按钮（带语言选择） */}
            <Button
              variant="outlined"
              size="small"
              startIcon={<Translate fontSize="small" />}
              onClick={() => handleAction(() => translate({ content, targetLang }).unwrap())}
              disabled={isLoading || aiNotReady}
            >
              翻译为{targetLang}
            </Button>
            <Tooltip title="选择目标语言">
              <IconButton
                size="small"
                onClick={(e) => setLangAnchorEl(e.currentTarget)}
                sx={{ ml: -0.5 }}
              >
                <ExpandMore fontSize="small" />
              </IconButton>
            </Tooltip>
          </Box>

          {aiNotReady && (
            <Alert severity="warning" sx={{ mb: 2, py: 0 }}>
              AI 服务未就绪：管理后台配置未生效，或 AI 服务无法连通管理后台。请检查 Nacos/服务注册状态，也可在 AI 服务环境变量中设置 AI_API_KEY、AI_BASE_URL、AI_MODEL_NAME。
            </Alert>
          )}

          {/* 语言选择菜单 */}
          <Menu
            anchorEl={langAnchorEl}
            open={Boolean(langAnchorEl)}
            onClose={() => setLangAnchorEl(null)}
          >
            {LANG_OPTIONS.map((lang) => (
              <MenuItem
                key={lang.value}
                onClick={() => {
                  setTargetLang(lang.value);
                  setLangAnchorEl(null);
                }}
                selected={targetLang === lang.value}
              >
                <ListItemText>{lang.label}</ListItemText>
                {targetLang === lang.value && (
                  <ListItemIcon sx={{ minWidth: 'auto', ml: 1 }}>
                    <Check fontSize="small" color="primary" />
                  </ListItemIcon>
                )}
              </MenuItem>
            ))}
          </Menu>

          {/* 加载状态 */}
          {isLoading && (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', py: 3 }}>
              <CircularProgress size={24} />
              <Typography variant="body2" sx={{ ml: 1, color: 'text.secondary' }}>AI处理中...</Typography>
            </Box>
          )}

          {/* 结果展示 */}
          {result && !isLoading && (
            <Box>
              <Divider sx={{ my: 1 }} />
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
                {result}
              </Typography>
              <Box sx={{ display: 'flex', gap: 1, mt: 1, justifyContent: 'flex-end' }}>
                <Button size="small" startIcon={<ContentCopy />} onClick={handleCopy}>复制</Button>
                {onApply && (
                  <Button size="small" variant="contained" onClick={() => onApply(result)}>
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

export default AIWritingAssistant;
