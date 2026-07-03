import { useEffect, useRef } from 'react';

export interface KeyboardShortcut {
  key: string;
  ctrlKey?: boolean;
  shiftKey?: boolean;
  altKey?: boolean;
  metaKey?: boolean;
  action: () => void;
  description: string;
  allowInInput?: boolean; // 是否允许在输入框中工作
}

export const useKeyboardShortcuts = (shortcuts: KeyboardShortcut[]) => {
  // 使用 ref 存储 shortcuts，避免 shortcuts 引用变化导致事件监听器频繁重绑定
  const shortcutsRef = useRef(shortcuts);
  shortcutsRef.current = shortcuts;

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      const isRealInput = (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') && !(target as HTMLInputElement).readOnly;
      const isInputFocused = isRealInput || target.isContentEditable;

      for (const shortcut of shortcutsRef.current) {
        // 如果快捷键不允许在输入框中工作，且当前焦点在可编辑输入框中，则跳过
        // readOnly 输入框（如笔记卡片中的标题/内容）不算作"聚焦在输入框"
        if (isInputFocused && !shortcut.allowInInput) {
          continue;
        }

        const ctrlMatch = shortcut.ctrlKey ? event.ctrlKey : !event.ctrlKey;
        const shiftMatch = shortcut.shiftKey ? event.shiftKey : !event.shiftKey;
        const altMatch = shortcut.altKey ? event.altKey : !event.altKey;
        const metaMatch = shortcut.metaKey ? event.metaKey : !event.metaKey;

        if (
          event.key &&
          event.key.toLowerCase() === shortcut.key.toLowerCase() &&
          ctrlMatch &&
          shiftMatch &&
          altMatch &&
          metaMatch
        ) {
          event.preventDefault();
          shortcut.action();
          break;
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);
};

// 快捷键帮助对话框内容
export const shortcutHelp = [
  { keys: ['N'], description: '新建笔记' },
  { keys: ['/'], description: '聚焦搜索' },
  { keys: ['Esc'], description: '关闭对话框/取消操作' },
  { keys: ['E'], description: '编辑笔记（悬停/选中时）' },
  { keys: ['A'], description: '归档笔记（悬停/选中时）' },
  { keys: ['Delete'], description: '删除笔记（悬停/选中时）' },
  { keys: ['?'], description: '显示快捷键帮助' },
  { keys: ['Ctrl', 'B'], description: '切换侧边栏' },
  { keys: ['Ctrl', 'Shift', 'D'], description: '切换暗黑模式' },
  { keys: ['↑'], description: '选择上一个笔记' },
  { keys: ['↓'], description: '选择下一个笔记' },
  { keys: ['Enter'], description: '打开选中的笔记' },
];
