import { useState, useMemo, useCallback } from 'react';
import {
  Dialog,
  DialogTitle,
  DialogContent,
  Box,
  Typography,
  IconButton,
  Chip,
  styled,
  TextField,
  InputAdornment,
  Tab,
  Tabs,
  Tooltip,
  Switch,
  FormControlLabel,
  Alert,
  Snackbar,
} from '@mui/material';
import { 
  Close as CloseIcon, 
  Keyboard as KeyboardIcon, 
  Search as SearchIcon,
  Info as InfoIcon,
  Warning as WarningIcon,
  CheckCircle as CheckCircleIcon,
} from '@mui/icons-material';
import { useI18n } from '../contexts/I18nContext';
import { parseShortcut, type ShortcutGroup, type ShortcutConfig, detectShortcutConflict } from '../hooks/useKeyboardShortcuts';

const ShortcutKey = styled(Chip)(({ theme }) => ({
  height: 28,
  fontSize: 13,
  fontFamily: 'monospace',
  fontWeight: 600,
  backgroundColor: theme.palette.mode === 'dark' ? theme.palette.grey[800] : theme.palette.grey[100],
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: 6,
  minWidth: 60,
  justifyContent: 'center',
}));

const ShortcutItem = styled(Box)(({ theme }) => ({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: theme.spacing(0.75, 1),
  borderRadius: theme.shape.borderRadius,
  transition: 'background-color 0.2s',
  '&:hover': {
    backgroundColor: theme.palette.action.hover,
  },
}));

const GroupContainer = styled(Box)(({ theme }) => ({
  marginBottom: theme.spacing(3),
}));

const GroupHeader = styled(Box)(({ theme }) => ({
  display: 'flex',
  alignItems: 'center',
  gap: theme.spacing(1),
  marginBottom: theme.spacing(1.5),
}));

interface ShortcutHelpDialogProps {
  open: boolean;
  onClose: () => void;
  shortcutGroups: ShortcutGroup[];
  onToggleShortcut?: (group: string, index: number) => void;
  onResetDefaults?: () => void;
}

export default function ShortcutHelpDialog({ 
  open, 
  onClose, 
  shortcutGroups,
  onToggleShortcut,
  onResetDefaults,
}: ShortcutHelpDialogProps) {
  const { t } = useI18n();
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState(0);
  const [showDisabled, setShowDisabled] = useState(true);
  const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' | 'info' }>({
    open: false,
    message: '',
    severity: 'info',
  });

  // 过滤快捷键
  const filteredGroups = useMemo(() => {
    if (!searchQuery.trim()) {
      return shortcutGroups;
    }

    const lowerQuery = searchQuery.toLowerCase();
    return shortcutGroups
      .map(group => ({
        ...group,
        shortcuts: group.shortcuts.filter(shortcut =>
          shortcut.description.toLowerCase().includes(lowerQuery) ||
          parseShortcut(shortcut).toLowerCase().includes(lowerQuery) ||
          shortcut.key.toLowerCase().includes(lowerQuery)
        ),
      }))
      .filter(group => group.shortcuts.length > 0);
  }, [shortcutGroups, searchQuery]);

  // 检查快捷键冲突
  const conflicts = useMemo(() => {
    const allShortcuts = shortcutGroups.flatMap(group => group.shortcuts);
    const conflictList: Array<{ shortcut: ShortcutConfig; conflictingWith: ShortcutConfig }> = [];
    
    for (let i = 0; i < allShortcuts.length; i++) {
      for (let j = i + 1; j < allShortcuts.length; j++) {
        const { hasConflict, conflictingWith } = detectShortcutConflict(allShortcuts, allShortcuts[i]);
        if (hasConflict && conflictingWith) {
          conflictList.push({ shortcut: allShortcuts[i], conflictingWith });
        }
      }
    }
    
    return conflictList;
  }, [shortcutGroups]);

  // 统计信息
  const stats = useMemo(() => {
    const allShortcuts = shortcutGroups.flatMap(group => group.shortcuts);
    return {
      total: allShortcuts.length,
      enabled: allShortcuts.filter(s => !s.disabled).length,
      disabled: allShortcuts.filter(s => s.disabled).length,
      groups: shortcutGroups.length,
    };
  }, [shortcutGroups]);

  const handleToggleShortcut = useCallback((group: string, index: number) => {
    if (onToggleShortcut) {
      onToggleShortcut(group, index);
      setSnackbar({
        open: true,
        message: '快捷键状态已更新',
        severity: 'success',
      });
    }
  }, [onToggleShortcut]);

  const handleResetDefaults = useCallback(() => {
    if (onResetDefaults) {
      onResetDefaults();
      setSnackbar({
        open: true,
        message: '已重置为默认快捷键',
        severity: 'success',
      });
    }
  }, [onResetDefaults]);

  const handleCloseSnackbar = useCallback(() => {
    setSnackbar(prev => ({ ...prev, open: false }));
  }, []);

  return (
    <>
      <Dialog
        open={open}
        onClose={onClose}
        maxWidth="md"
        fullWidth
        slotProps={{
          paper: {
            sx: {
              borderRadius: 3,
              maxHeight: '80vh',
            },
          },
        }}
      >
        <DialogTitle
          component="div"
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            pb: 1,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <KeyboardIcon color="primary" />
            <Typography variant="h6" sx={{ fontWeight: 600 }}>
              {t.shortcuts.title}
            </Typography>
          </Box>
          <IconButton onClick={onClose} size="small">
            <CloseIcon />
          </IconButton>
        </DialogTitle>

        <DialogContent sx={{ pt: 0 }}>
          {/* 搜索栏 */}
          <TextField
            fullWidth
            size="small"
            placeholder="搜索快捷键..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon color="action" />
                  </InputAdornment>
                ),
              },
            }}
            sx={{ mb: 2 }}
          />

          {/* 统计信息 */}
          <Box sx={{ display: 'flex', gap: 2, mb: 2, flexWrap: 'wrap' }}>
            <Chip
              icon={<InfoIcon />}
              label={`共 ${stats.total} 个快捷键`}
              size="small"
              variant="outlined"
            />
            <Chip
              icon={<CheckCircleIcon />}
              label={`${stats.enabled} 个已启用`}
              size="small"
              color="success"
              variant="outlined"
            />
            {stats.disabled > 0 && (
              <Chip
                icon={<WarningIcon />}
                label={`${stats.disabled} 个已禁用`}
                size="small"
                color="warning"
                variant="outlined"
              />
            )}
            {conflicts.length > 0 && (
              <Chip
                icon={<WarningIcon />}
                label={`${conflicts.length} 个冲突`}
                size="small"
                color="error"
                variant="outlined"
              />
            )}
          </Box>

          {/* 选项 */}
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
            <FormControlLabel
              control={
                <Switch
                  checked={showDisabled}
                  onChange={(e) => setShowDisabled(e.target.checked)}
                  size="small"
                />
              }
              label="显示已禁用的快捷键"
            />
            {onResetDefaults && (
              <Tooltip title="重置所有快捷键为默认设置">
                <IconButton size="small" onClick={handleResetDefaults}>
                  <Typography variant="caption" color="primary">
                    重置默认
                  </Typography>
                </IconButton>
              </Tooltip>
            )}
          </Box>

          {/* 冲突警告 */}
          {conflicts.length > 0 && (
            <Alert severity="warning" sx={{ mb: 2 }}>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                发现 {conflicts.length} 个快捷键冲突：
              </Typography>
              {conflicts.slice(0, 3).map((conflict, index) => (
                <Typography key={index} variant="caption">
                  {parseShortcut(conflict.shortcut)} 与 {parseShortcut(conflict.conflictingWith)} 冲突
                </Typography>
              ))}
              {conflicts.length > 3 && (
                <Typography variant="caption">
                  还有 {conflicts.length - 3} 个冲突...
                </Typography>
              )}
            </Alert>
          )}

          {/* 快捷键分组标签 */}
          <Tabs
            value={activeTab}
            onChange={(_, newValue) => setActiveTab(newValue)}
            variant="scrollable"
            scrollButtons="auto"
            sx={{ mb: 2, minHeight: 36 }}
          >
            {filteredGroups.map((group, _index) => (
              <Tab
                key={group.name}
                label={`${group.name} (${group.shortcuts.length})`}
                sx={{ minHeight: 36, textTransform: 'none', fontWeight: 500 }}
              />
            ))}
          </Tabs>

          {/* 快捷键列表 */}
          {filteredGroups.map((group, groupIndex) => (
            <GroupContainer
              key={group.name}
              sx={{ display: activeTab === groupIndex ? 'block' : 'none' }}
            >
              <GroupHeader>
                <Typography
                  variant="subtitle2"
                  color="text.secondary"
                  sx={{ textTransform: 'uppercase', letterSpacing: 0.5, fontWeight: 600 }}
                >
                  {group.name}
                </Typography>
                {group.icon && group.icon}
              </GroupHeader>
              
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
                {group.shortcuts
                  .filter(shortcut => showDisabled || !shortcut.disabled)
                  .map((shortcut, index) => (
                    <ShortcutItem
                      key={index}
                      sx={{
                        opacity: shortcut.disabled ? 0.5 : 1,
                      }}
                    >
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Typography variant="body2" sx={{ minWidth: 200 }}>
                          {shortcut.description}
                        </Typography>
                        {shortcut.category && (
                          <Chip
                            label={shortcut.category}
                            size="small"
                            sx={{ height: 20, fontSize: 10 }}
                          />
                        )}
                      </Box>
                      
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <ShortcutKey 
                          label={parseShortcut(shortcut)} 
                          variant="outlined"
                          color={shortcut.disabled ? 'default' : 'primary'}
                        />
                        {onToggleShortcut && (
                          <Tooltip title={shortcut.disabled ? '启用' : '禁用'}>
                            <Switch
                              checked={!shortcut.disabled}
                              onChange={() => handleToggleShortcut(group.name, index)}
                              size="small"
                            />
                          </Tooltip>
                        )}
                      </Box>
                    </ShortcutItem>
                  ))}
              </Box>
            </GroupContainer>
          ))}

          {/* 无结果提示 */}
          {filteredGroups.length === 0 && (
            <Box sx={{ textAlign: 'center', py: 4 }}>
              <Typography variant="body1" color="text.secondary">
                未找到匹配的快捷键
              </Typography>
              <Typography variant="caption" color="text.secondary">
                尝试使用不同的搜索词
              </Typography>
            </Box>
          )}

          <Box sx={{ mt: 3, pt: 2, borderTop: 1, borderColor: 'divider', textAlign: 'center' }}>
            <Typography variant="caption" color="text.secondary">
              {t.shortcuts.pressToClose}
            </Typography>
          </Box>
        </DialogContent>
      </Dialog>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={2000}
        onClose={handleCloseSnackbar}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert onClose={handleCloseSnackbar} severity={snackbar.severity} sx={{ width: '100%' }}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </>
  );
}
