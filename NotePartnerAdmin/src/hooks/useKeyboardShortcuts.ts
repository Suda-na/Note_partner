import { useEffect, useCallback, useRef, useState } from 'react';

export interface ShortcutConfig {
  key: string;
  ctrl?: boolean;
  shift?: boolean;
  alt?: boolean;
  meta?: boolean;
  action: () => void;
  description: string;
  disabled?: boolean;
  category?: string;
  conflictWith?: string; // 冲突的快捷键ID
}

export interface ShortcutGroup {
  name: string;
  shortcuts: ShortcutConfig[];
  icon?: React.ReactNode;
}

// 快捷键冲突检测
export const detectShortcutConflict = (
  shortcuts: ShortcutConfig[],
  newShortcut: ShortcutConfig
): { hasConflict: boolean; conflictingWith?: ShortcutConfig } => {
  const newKey = `${newShortcut.ctrl ? 'ctrl+' : ''}${newShortcut.shift ? 'shift+' : ''}${newShortcut.alt ? 'alt+' : ''}${newShortcut.meta ? 'meta+' : ''}${newShortcut.key.toLowerCase()}`;
  
  for (const existing of shortcuts) {
    if (existing === newShortcut) continue;
    if (existing.disabled) continue;
    
    const existingKey = `${existing.ctrl ? 'ctrl+' : ''}${existing.shift ? 'shift+' : ''}${existing.alt ? 'alt+' : ''}${existing.meta ? 'meta+' : ''}${existing.key.toLowerCase()}`;
    
    if (newKey === existingKey) {
      return { hasConflict: true, conflictingWith: existing };
    }
  }
  
  return { hasConflict: false };
};

// 默认快捷键配置
export const defaultShortcuts: ShortcutGroup[] = [
  {
    name: '通用',
    shortcuts: [
      {
        key: 'k',
        ctrl: true,
        action: () => {}, // 由外部覆盖
        description: '打开全局搜索',
      },
      {
        key: 'b',
        ctrl: true,
        action: () => {},
        description: '切换侧边栏',
      },
      {
        key: 'd',
        ctrl: true,
        shift: true,
        action: () => {},
        description: '切换主题',
      },
      {
        key: 'l',
        ctrl: true,
        action: () => {},
        description: '切换语言',
      },
      {
        key: 'q',
        ctrl: true,
        action: () => {},
        description: '退出登录',
      },
      {
        key: 'Escape',
        action: () => {},
        description: '关闭对话框/返回',
      },
      {
        key: '?',
        action: () => {},
        description: '显示快捷键帮助',
      },
    ],
  },
  {
    name: '导航',
    shortcuts: [
      {
        key: '1',
        alt: true,
        action: () => {},
        description: '仪表盘',
      },
      {
        key: '2',
        alt: true,
        action: () => {},
        description: '用户管理',
      },
      {
        key: '3',
        alt: true,
        action: () => {},
        description: '笔记管理',
      },
      {
        key: '4',
        alt: true,
        action: () => {},
        description: '标签管理',
      },
      {
        key: '5',
        alt: true,
        action: () => {},
        description: '操作日志',
      },
      {
        key: '6',
        alt: true,
        action: () => {},
        description: '系统设置',
      },
    ],
  },
];

// 检查是否在输入框中
const isInputElement = (target: EventTarget | null): boolean => {
  if (!target) return false;
  const element = target as HTMLElement;
  const tagName = element.tagName.toLowerCase();
  return (
    tagName === 'input' ||
    tagName === 'textarea' ||
    tagName === 'select' ||
    element.isContentEditable
  );
};

// 解析快捷键字符串
export const parseShortcut = (shortcut: ShortcutConfig): string => {
  const parts: string[] = [];
  if (shortcut.ctrl) parts.push('Ctrl');
  if (shortcut.alt) parts.push('Alt');
  if (shortcut.shift) parts.push('Shift');
  if (shortcut.meta) parts.push('⌘');
  
  const keyMap: Record<string, string> = {
    Escape: 'Esc',
    ArrowUp: '↑',
    ArrowDown: '↓',
    ArrowLeft: '←',
    ArrowRight: '→',
    Enter: '↵',
    ' ': 'Space',
  };
  
  parts.push(keyMap[shortcut.key] || shortcut.key.toUpperCase());
  return parts.join(' + ');
};

interface UseKeyboardShortcutsOptions {
  shortcuts: ShortcutConfig[];
  enabled?: boolean;
  onShortcutTriggered?: (shortcut: ShortcutConfig) => void;
}

export const useKeyboardShortcuts = ({ shortcuts, enabled = true, onShortcutTriggered }: UseKeyboardShortcutsOptions) => {
  const shortcutsRef = useRef(shortcuts);
  shortcutsRef.current = shortcuts;
  const triggeredRef = useRef<Set<string>>(new Set());

  const handleKeyDown = useCallback((event: KeyboardEvent) => {
    if (!enabled) return;

    // 如果在输入框中，只处理 Escape 和一些特定快捷键
    if (isInputElement(event.target) && event.key !== 'Escape') {
      // 允许在输入框中使用 Ctrl+A (全选), Ctrl+C (复制), Ctrl+V (粘贴) 等
      if (event.ctrlKey || event.metaKey) {
        const allowedKeys = ['a', 'c', 'v', 'x', 'z', 'y'];
        if (!allowedKeys.includes(event.key.toLowerCase())) {
          return;
        }
      } else {
        return;
      }
    }

    const matchedShortcut = shortcutsRef.current.find((shortcut) => {
      if (shortcut.disabled) return false;

      const keyMatch = event.key.toLowerCase() === shortcut.key.toLowerCase();
      const ctrlMatch = shortcut.ctrl !== undefined ? (shortcut.ctrl ? (event.ctrlKey || event.metaKey) : !(event.ctrlKey || event.metaKey)) : true;
      const shiftMatch = shortcut.shift !== undefined ? (shortcut.shift ? event.shiftKey : !event.shiftKey) : true;
      const altMatch = shortcut.alt !== undefined ? (shortcut.alt ? event.altKey : !event.altKey) : true;

      return keyMatch && ctrlMatch && shiftMatch && altMatch;
    });

    if (matchedShortcut) {
      // 防止重复触发
      const shortcutId = `${matchedShortcut.ctrl ? 'ctrl+' : ''}${matchedShortcut.shift ? 'shift+' : ''}${matchedShortcut.alt ? 'alt+' : ''}${matchedShortcut.meta ? 'meta+' : ''}${matchedShortcut.key}`;
      
      if (!triggeredRef.current.has(shortcutId)) {
        triggeredRef.current.add(shortcutId);
        
        event.preventDefault();
        event.stopPropagation();
        matchedShortcut.action();
        
        // 通知快捷键被触发
        if (onShortcutTriggered) {
          onShortcutTriggered(matchedShortcut);
        }
        
        // 100ms后允许再次触发
        setTimeout(() => {
          triggeredRef.current.delete(shortcutId);
        }, 100);
      }
    }
  }, [enabled, onShortcutTriggered]);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);
  
  // 返回当前激活的快捷键列表
  return {
    activeShortcuts: shortcuts.filter(s => !s.disabled),
    disabledShortcuts: shortcuts.filter(s => s.disabled),
  };
};

// 快捷键帮助对话框组件用的hook
export const useShortcutHelp = () => {
  const [open, setOpen] = useState(false);

  const toggle = useCallback(() => {
    setOpen(prev => !prev);
  }, []);

  const close = useCallback(() => {
    setOpen(false);
  }, []);

  return { open, toggle, close };
};

// 快捷键管理Hook
export const useShortcutManager = (initialShortcuts: ShortcutGroup[]) => {
  const [shortcutGroups, setShortcutGroups] = useState<ShortcutGroup[]>(initialShortcuts);
  const [customShortcuts, setCustomShortcuts] = useState<Map<string, ShortcutConfig>>(new Map());
  const [conflicts, setConflicts] = useState<Array<{ shortcut: ShortcutConfig; conflictingWith: ShortcutConfig }>>([]);
  
  // 添加快捷键
  const addShortcut = useCallback((group: string, shortcut: ShortcutConfig) => {
    setShortcutGroups(prev => {
      const newGroups = [...prev];
      const groupIndex = newGroups.findIndex(g => g.name === group);
      
      if (groupIndex >= 0) {
        // 检查冲突
        const allShortcuts = newGroups.flatMap(g => g.shortcuts);
        const { hasConflict, conflictingWith } = detectShortcutConflict(allShortcuts, shortcut);
        
        if (hasConflict && conflictingWith) {
          setConflicts(prev => [...prev, { shortcut, conflictingWith }]);
          return prev;
        }
        
        newGroups[groupIndex] = {
          ...newGroups[groupIndex],
          shortcuts: [...newGroups[groupIndex].shortcuts, shortcut],
        };
      }
      
      return newGroups;
    });
  }, []);
  
  // 移除快捷键
  const removeShortcut = useCallback((group: string, shortcutIndex: number) => {
    setShortcutGroups(prev => {
      const newGroups = [...prev];
      const groupIndex = newGroups.findIndex(g => g.name === group);
      
      if (groupIndex >= 0) {
        const newShortcuts = [...newGroups[groupIndex].shortcuts];
        newShortcuts.splice(shortcutIndex, 1);
        
        newGroups[groupIndex] = {
          ...newGroups[groupIndex],
          shortcuts: newShortcuts,
        };
      }
      
      return newGroups;
    });
  }, []);
  
  // 禁用/启用快捷键
  const toggleShortcut = useCallback((group: string, shortcutIndex: number) => {
    setShortcutGroups(prev => {
      const newGroups = [...prev];
      const groupIndex = newGroups.findIndex(g => g.name === group);
      
      if (groupIndex >= 0) {
        const newShortcuts = [...newGroups[groupIndex].shortcuts];
        newShortcuts[shortcutIndex] = {
          ...newShortcuts[shortcutIndex],
          disabled: !newShortcuts[shortcutIndex].disabled,
        };
        
        newGroups[groupIndex] = {
          ...newGroups[groupIndex],
          shortcuts: newShortcuts,
        };
      }
      
      return newGroups;
    });
  }, []);
  
  // 重置为默认快捷键
  const resetToDefaults = useCallback(() => {
    setShortcutGroups(initialShortcuts);
    setCustomShortcuts(new Map());
    setConflicts([]);
  }, [initialShortcuts]);
  
  // 清除冲突
  const clearConflicts = useCallback(() => {
    setConflicts([]);
  }, []);
  
  // 获取所有快捷键
  const getAllShortcuts = useCallback(() => {
    return shortcutGroups.flatMap(group => group.shortcuts);
  }, [shortcutGroups]);
  
  // 搜索快捷键
  const searchShortcuts = useCallback((query: string) => {
    const allShortcuts = shortcutGroups.flatMap(group => 
      group.shortcuts.map(shortcut => ({
        ...shortcut,
        groupName: group.name,
      }))
    );
    
    const lowerQuery = query.toLowerCase();
    return allShortcuts.filter(shortcut => 
      shortcut.description.toLowerCase().includes(lowerQuery) ||
      parseShortcut(shortcut).toLowerCase().includes(lowerQuery) ||
      shortcut.key.toLowerCase().includes(lowerQuery)
    );
  }, [shortcutGroups]);
  
  return {
    shortcutGroups,
    setShortcutGroups,
    customShortcuts,
    conflicts,
    addShortcut,
    removeShortcut,
    toggleShortcut,
    resetToDefaults,
    clearConflicts,
    getAllShortcuts,
    searchShortcuts,
  };
};


