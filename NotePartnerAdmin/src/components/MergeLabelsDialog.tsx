import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Dialog, DialogTitle, DialogContent, DialogActions,
  Button, Box, Typography, CircularProgress, alpha, useTheme,
  FormControl, InputLabel, Select, MenuItem, Chip, List, ListItem,
  ListItemIcon, ListItemText, Checkbox, Divider, Alert
} from '@mui/material';
import { Merge as MergeIcon, Label as LabelIcon, Star, Warning } from '@mui/icons-material';

interface LabelItem {
  id: number;
  name: string;
  isImportant: boolean;
  noteCount: number;
}

interface MergeLabelsDialogProps {
  open: boolean;
  labels: LabelItem[];
  selectedIds: number[];
  onSubmit: (data: { labelIds: number[]; primaryLabelId: number }) => Promise<void>;
  onCancel: () => void;
  loading?: boolean;
}

export default function MergeLabelsDialog({
  open, labels, selectedIds, onSubmit, onCancel, loading = false
}: MergeLabelsDialogProps) {
  const theme = useTheme();
  const [primaryLabelId, setPrimaryLabelId] = useState<number>(0);
  const [error, setError] = useState('');

  // 获取选中的标签（使用 useMemo 避免每次渲染创建新引用）
  const selectedLabels = useMemo(() => labels.filter(l => selectedIds.includes(l.id)), [labels, selectedIds]);

  // 初始化主标签选择
  useEffect(() => {
    if (open && selectedLabels.length > 0) {
      // 默认选择第一个标签作为主标签
      setPrimaryLabelId(selectedLabels[0].id);
      setError('');
    }
  }, [open, selectedIds]);

  // 验证
  const validate = useCallback(() => {
    if (selectedIds.length < 2) {
      setError('请至少选择两个标签进行合并');
      return false;
    }
    if (!primaryLabelId) {
      setError('请选择一个主标签');
      return false;
    }
    if (!selectedIds.includes(primaryLabelId)) {
      setError('主标签必须在选中的标签中');
      return false;
    }
    setError('');
    return true;
  }, [selectedIds, primaryLabelId]);

  // 处理提交
  const handleSubmit = async () => {
    if (!validate()) return;
    
    await onSubmit({
      labelIds: selectedIds,
      primaryLabelId,
    });
  };

  // 计算受影响笔记总数
  const totalAffectedNotes = selectedLabels
    .filter(l => l.id !== primaryLabelId)
    .reduce((sum, l) => sum + l.noteCount, 0);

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
          background: `linear-gradient(90deg, ${theme.palette.warning.main}, ${theme.palette.warning.light})`,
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
              backgroundColor: alpha(theme.palette.warning.main, 0.1),
            }}
          >
            <MergeIcon sx={{ color: theme.palette.warning.main }} />
          </Box>
          <Typography variant="h6" sx={{ fontWeight: 700 }}>
            合并标签
          </Typography>
        </Box>
      </DialogTitle>

      <DialogContent sx={{ pt: 2 }}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, mt: 1 }}>
          {/* 警告提示 */}
          <Alert severity="warning" icon={<Warning />} sx={{ borderRadius: 2 }}>
            <Typography variant="body2">
              合并后，其他标签将被删除，其关联的笔记将转移到主标签。此操作不可撤销。
            </Typography>
          </Alert>

          {/* 选中的标签列表 */}
          <Box>
            <Typography variant="subtitle2" sx={{ mb: 1.5, fontWeight: 600 }}>
              已选标签 ({selectedLabels.length})
            </Typography>
            <List dense sx={{ bgcolor: 'background.paper', borderRadius: 2, border: '1px solid', borderColor: 'divider' }}>
              {selectedLabels.map((label, index) => (
                <Box key={label.id}>
                  {index > 0 && <Divider />}
                  <ListItem
                    sx={{
                      bgcolor: label.id === primaryLabelId ? alpha(theme.palette.primary.main, 0.05) : 'transparent',
                    }}
                  >
                    <ListItemIcon sx={{ minWidth: 40 }}>
                      <Checkbox
                        checked={label.id === primaryLabelId}
                        onChange={() => setPrimaryLabelId(label.id)}
                        color="primary"
                        disabled={loading}
                      />
                    </ListItemIcon>
                    <ListItemIcon sx={{ minWidth: 36 }}>
                      <LabelIcon sx={{ color: label.isImportant ? theme.palette.warning.main : theme.palette.text.secondary }} />
                    </ListItemIcon>
                    <ListItemText
                      primary={
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Typography variant="body2" sx={{ fontWeight: 500 }}>
                            {label.name}
                          </Typography>
                          {label.isImportant && (
                            <Star sx={{ fontSize: 14, color: 'warning.main' }} />
                          )}
                          {label.id === primaryLabelId && (
                            <Chip label="主标签" size="small" color="primary" variant="outlined" />
                          )}
                        </Box>
                      }
                      secondary={`关联笔记: ${label.noteCount}`}
                    />
                  </ListItem>
                </Box>
              ))}
            </List>
          </Box>

          {/* 主标签选择 */}
          <FormControl fullWidth error={!!error}>
            <InputLabel>选择主标签</InputLabel>
            <Select
              value={primaryLabelId}
              label="选择主标签"
              onChange={(e) => {
                setPrimaryLabelId(e.target.value as number);
                setError('');
              }}
              disabled={loading}
            >
              {selectedLabels.map((label) => (
                <MenuItem key={label.id} value={label.id}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <LabelIcon sx={{ fontSize: 18, color: label.isImportant ? 'warning.main' : 'text.secondary' }} />
                    <Typography>{label.name}</Typography>
                    <Chip
                      label={`${label.noteCount} 笔记`}
                      size="small"
                      variant="outlined"
                      sx={{ ml: 'auto' }}
                    />
                  </Box>
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          {/* 合并影响说明 */}
          <Box sx={{ bgcolor: 'grey.50', p: 2, borderRadius: 2 }}>
            <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 600 }}>
              合并影响
            </Typography>
            <Typography variant="body2" color="text.secondary">
              • 将删除 {selectedLabels.length - 1} 个标签
            </Typography>
            <Typography variant="body2" color="text.secondary">
              • 影响 {totalAffectedNotes} 个笔记的标签关联
            </Typography>
            <Typography variant="body2" color="text.secondary">
              • 所有关联笔记将转移到主标签 "{selectedLabels.find(l => l.id === primaryLabelId)?.name}"
            </Typography>
          </Box>

          {/* 错误提示 */}
          {error && (
            <Alert severity="error" sx={{ borderRadius: 2 }}>
              {error}
            </Alert>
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
          color="warning"
          disabled={loading || selectedIds.length < 2}
          sx={{
            borderRadius: 2,
            px: 3,
            py: 1,
            textTransform: 'none',
            fontWeight: 600,
            minWidth: 100,
            '&:hover': {
              boxShadow: `0 4px 12px ${alpha(theme.palette.warning.main, 0.4)}`,
            },
          }}
        >
          {loading ? (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <CircularProgress size={18} color="inherit" />
              <span>合并中...</span>
            </Box>
          ) : (
            `合并 ${selectedIds.length} 个标签`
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
