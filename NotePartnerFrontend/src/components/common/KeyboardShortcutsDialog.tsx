import React from 'react';
import { Dialog, DialogTitle, DialogContent, IconButton, Typography, Box } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import KeyboardIcon from '@mui/icons-material/Keyboard';
import './KeyboardShortcutsDialog.scss';

interface Shortcut {
  keys: string[];
  description: string;
  category?: string; // 快捷键类别
}

interface KeyboardShortcutsDialogProps {
  open: boolean;
  onClose: () => void;
  shortcuts?: Shortcut[];
}

const defaultShortcuts: Shortcut[] = [
  // 基本操作
  { keys: ['N'], description: '新建笔记', category: '基本操作' },
  { keys: ['/'], description: '聚焦搜索', category: '基本操作' },
  { keys: ['Esc'], description: '关闭弹窗', category: '基本操作' },
  { keys: ['?'], description: '显示快捷键帮助', category: '基本操作' },
  
  // 笔记操作
  { keys: ['E'], description: '编辑笔记（悬停/选中时）', category: '笔记操作' },
  { keys: ['A'], description: '归档笔记（悬停/选中时）', category: '笔记操作' },
  { keys: ['Delete'], description: '删除笔记（悬停/选中时）', category: '笔记操作' },
  { keys: ['Ctrl', 'S'], description: '保存当前笔记', category: '笔记操作' },
  { keys: ['Enter'], description: '打开选中的笔记', category: '笔记操作' },
  
  // 导航
  { keys: ['↑'], description: '选择上一个笔记', category: '导航' },
  { keys: ['↓'], description: '选择下一个笔记', category: '导航' },
  
  // 界面控制
  { keys: ['Ctrl', 'B'], description: '切换侧边栏', category: '界面控制' },
  { keys: ['Ctrl', 'Shift', 'D'], description: '切换暗黑模式', category: '界面控制' },
  { keys: ['Ctrl', 'Shift', 'P'], description: '切换视图模式', category: '界面控制' },
];

export const KeyboardShortcutsDialog: React.FC<KeyboardShortcutsDialogProps> = ({
  open,
  onClose,
  shortcuts = defaultShortcuts,
}) => {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      className="keyboard-shortcuts-dialog"
    >
      <DialogTitle className="keyboard-shortcuts-dialog__title">
        <Box display="flex" alignItems="center" gap={1}>
          <KeyboardIcon />
          <Typography variant="h6" component="span">
            键盘快捷键
          </Typography>
        </Box>
        <IconButton
          aria-label="关闭"
          onClick={onClose}
          className="keyboard-shortcuts-dialog__close"
        >
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      
      <DialogContent className="keyboard-shortcuts-dialog__content">
        {/* 按类别分组显示快捷键 */}
        {(() => {
          // 按类别分组
          const grouped: Record<string, Shortcut[]> = {};
          shortcuts.forEach(shortcut => {
            const category = shortcut.category || '其他';
            if (!grouped[category]) {
              grouped[category] = [];
            }
            grouped[category].push(shortcut);
          });
          
          return Object.entries(grouped).map(([category, categoryShortcuts]) => (
            <div key={category} className="keyboard-shortcut-category">
              <Typography variant="subtitle1" className="keyboard-shortcut-category-title">
                {category}
              </Typography>
              <div className="keyboard-shortcuts-list">
                {categoryShortcuts.map((shortcut, index) => (
                  <div key={index} className="keyboard-shortcut-item">
                    <div className="keyboard-shortcut-keys">
                      {shortcut.keys.map((key, keyIndex) => (
                        <React.Fragment key={keyIndex}>
                          <kbd className="keyboard-key">{key}</kbd>
                          {keyIndex < shortcut.keys.length - 1 && (
                            <span className="keyboard-separator">+</span>
                          )}
                        </React.Fragment>
                      ))}
                    </div>
                    <Typography className="keyboard-shortcut-description">
                      {shortcut.description}
                    </Typography>
                  </div>
                ))}
              </div>
            </div>
          ));
        })()}
        
        <Box className="keyboard-shortcuts-dialog__footer">
          <Typography variant="body2" color="textSecondary">
            提示：在输入框中时，部分快捷键将不会生效（如 Ctrl+S 可在输入框中使用）
          </Typography>
        </Box>
      </DialogContent>
    </Dialog>
  );
};