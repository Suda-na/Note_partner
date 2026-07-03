import { useMemo } from 'react';
import { useKeyboardShortcuts, KeyboardShortcut } from './useKeyboardShortcuts';
import { useHoveredNote } from 'contexts/HoveredNoteContext';
import { useToast } from 'contexts/ToastContext';

interface GlobalShortcutActions {
  openNewNote?: () => void;
  focusSearch?: () => void;
  closeDialog?: () => void;
  editNote?: (noteId: number) => void;
  archiveNote?: (noteId: number) => void;
  deleteNote?: (noteId: number) => void;
  toggleSidebar?: () => void;
  toggleDarkMode?: () => void;
  saveCurrentNote?: () => void; // 保存当前笔记
  toggleViewMode?: () => void; // 切换视图模式
}

/**
 * 全局键盘快捷键 Hook
 *
 * 快捷键说明：
 * - N          : 新建笔记
 * - /          : 聚焦搜索
 * - Esc        : 关闭弹窗/取消操作
 * - E          : 编辑当前笔记（鼠标悬停或键盘选中）
 * - A          : 归档当前笔记
 * - Delete     : 删除当前笔记（鼠标悬停或键盘选中）
 * - ?          : 显示快捷键帮助
 * - ↑ / ↓      : 在笔记列表中导航
 * - Enter      : 打开选中的笔记
 * - Ctrl + B   : 切换侧边栏
 * - Ctrl + Shift + D : 切换暗黑模式
 */
export const useGlobalKeyboardShortcuts = (actions: GlobalShortcutActions) => {
  const { getActiveNoteId, selectPrevNote, selectNextNote } = useHoveredNote();
  const { info } = useToast();

  const shortcuts: KeyboardShortcut[] = useMemo(() => [
    {
      key: 'n',
      action: () => {
        actions.openNewNote?.();
        info('新建笔记', 1500);
      },
      description: '新建笔记',
    },
    {
      key: '/',
      action: () => {
        actions.focusSearch?.();
        info('聚焦搜索', 1500);
      },
      description: '聚焦搜索',
    },
    {
      key: 'Escape',
      action: () => {
        actions.closeDialog?.();
        info('关闭弹窗', 1500);
      },
      description: '关闭弹窗',
    },
    {
      key: 'e',
      action: () => {
        const noteId = getActiveNoteId();
        if (noteId != null) {
          actions.editNote?.(noteId);
          info('编辑笔记', 1500);
        } else {
          info('请先用鼠标悬停或按 ↑↓ 选择笔记', 2000);
        }
      },
      description: '编辑笔记',
    },
    {
      key: 'a',
      action: () => {
        const noteId = getActiveNoteId();
        if (noteId != null) {
          actions.archiveNote?.(noteId);
          info('归档笔记', 1500);
        } else {
          info('请先用鼠标悬停或按 ↑↓ 选择笔记', 2000);
        }
      },
      description: '归档笔记',
    },

    {
      key: '?',
      shiftKey: true,
      action: () => {
        // 触发自定义事件，由 SideBar 监听并打开快捷键帮助弹窗
        window.dispatchEvent(new CustomEvent('toggle-shortcuts-dialog'));
      },
      description: '显示快捷键帮助',
    },
    {
      key: 'ArrowUp',
      action: () => {
        selectPrevNote();
      },
      description: '选择上一个笔记',
    },
    {
      key: 'ArrowDown',
      action: () => {
        selectNextNote();
      },
      description: '选择下一个笔记',
    },
    {
      key: 'Enter',
      action: () => {
        const noteId = getActiveNoteId();
        if (noteId != null) {
          actions.editNote?.(noteId);
        }
      },
      description: '打开选中的笔记',
    },
    {
      key: 'Delete',
      action: () => {
        const noteId = getActiveNoteId();
        if (noteId != null) {
          actions.deleteNote?.(noteId);
          info('删除笔记', 1500);
        } else {
          info('请先用鼠标悬停或按 ↑↓ 选择笔记', 2000);
        }
      },
      description: '删除笔记（悬停/选中时）',
    },
    {
      key: 'b',
      ctrlKey: true,
      action: () => {
        actions.toggleSidebar?.();
        info('切换侧边栏', 1500);
      },
      description: '切换侧边栏',
    },
    {
      key: 'd',
      ctrlKey: true,
      shiftKey: true,
      action: () => {
        actions.toggleDarkMode?.();
        info('切换暗黑模式', 1500);
      },
      description: '切换暗黑模式',
    },
    {
      key: 's',
      ctrlKey: true,
      action: () => {
        actions.saveCurrentNote?.();
        info('保存笔记', 1500);
      },
      description: '保存当前笔记',
      allowInInput: true, // 允许在输入框中工作
    },
    {
      key: 'p',
      ctrlKey: true,
      shiftKey: true,
      action: () => {
        actions.toggleViewMode?.();
        info('切换视图模式', 1500);
      },
      description: '切换视图模式',
    },
  ], [actions, getActiveNoteId, selectPrevNote, selectNextNote, info]);

  useKeyboardShortcuts(shortcuts);

  return {};
};

// 全局快捷键帮助列表（用于帮助弹窗）
export const globalShortcutHelp = [
  { keys: ['N'], description: '新建笔记' },
  { keys: ['/'], description: '聚焦搜索' },
  { keys: ['Esc'], description: '关闭弹窗' },
  { keys: ['E'], description: '编辑笔记（悬停/选中时）' },
  { keys: ['A'], description: '归档笔记（悬停/选中时）' },
  { keys: ['Delete'], description: '删除笔记（悬停/选中时）' },
  { keys: ['?'], description: '显示快捷键帮助' },
  { keys: ['↑', '↓'], description: '在笔记列表中导航' },
  { keys: ['Enter'], description: '打开选中的笔记' },
  { keys: ['Ctrl', 'B'], description: '切换侧边栏' },
  { keys: ['Ctrl', 'Shift', 'D'], description: '切换暗黑模式' },
  { keys: ['Ctrl', 'S'], description: '保存当前笔记' },
  { keys: ['Ctrl', 'Shift', 'P'], description: '切换视图模式' },
];
