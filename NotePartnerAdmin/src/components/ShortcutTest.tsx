import { useState, useCallback } from 'react';
import {
  Box,
  Typography,
  Card,
  CardContent,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  Chip,
  Button,
  Divider,
  Alert,
} from '@mui/material';
import {
  Keyboard as KeyboardIcon,
  CheckCircle as CheckCircleIcon,
  Info as InfoIcon,
} from '@mui/icons-material';
import { useKeyboardShortcuts, type ShortcutConfig } from '../hooks/useKeyboardShortcuts';

export default function ShortcutTest() {
  const [triggeredShortcuts, setTriggeredShortcuts] = useState<string[]>([]);
  const [testResults, setTestResults] = useState<Array<{ shortcut: string; success: boolean; message: string }>>([]);

  // 测试快捷键配置
  const testShortcuts: ShortcutConfig[] = [
    {
      key: 't',
      ctrl: true,
      shift: true,
      action: () => {
        setTriggeredShortcuts(prev => [...prev, 'Ctrl+Shift+T']);
        setTestResults(prev => [...prev, { shortcut: 'Ctrl+Shift+T', success: true, message: '测试快捷键触发成功' }]);
      },
      description: '测试快捷键',
    },
    {
      key: '1',
      alt: true,
      action: () => {
        setTriggeredShortcuts(prev => [...prev, 'Alt+1']);
        setTestResults(prev => [...prev, { shortcut: 'Alt+1', success: true, message: '导航快捷键触发成功' }]);
      },
      description: '测试导航快捷键',
    },
    {
      key: 'F5',
      action: () => {
        setTriggeredShortcuts(prev => [...prev, 'F5']);
        setTestResults(prev => [...prev, { shortcut: 'F5', success: true, message: '功能键触发成功' }]);
      },
      description: '测试功能键',
    },
  ];

  // 使用快捷键Hook
  const { activeShortcuts, disabledShortcuts } = useKeyboardShortcuts({
    shortcuts: testShortcuts,
    onShortcutTriggered: (shortcut) => {
      console.log('快捷键触发:', shortcut.description);
    },
  });

  // 清除测试结果
  const clearResults = useCallback(() => {
    setTriggeredShortcuts([]);
    setTestResults([]);
  }, []);

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h4" gutterBottom>
        <KeyboardIcon sx={{ mr: 1, verticalAlign: 'middle' }} />
        键盘快捷键测试
      </Typography>

      <Alert severity="info" sx={{ mb: 3 }}>
        请尝试按下以下快捷键进行测试：Ctrl+Shift+T、Alt+1、F5
      </Alert>

      <Box sx={{ display: 'flex', gap: 3, flexWrap: 'wrap' }}>
        {/* 快捷键列表 */}
        <Card sx={{ flex: 1, minWidth: 300 }}>
          <CardContent>
            <Typography variant="h6" gutterBottom>
              可用快捷键
            </Typography>
            <List>
              {activeShortcuts.map((shortcut, index) => (
                <ListItem key={index}>
                  <ListItemIcon>
                    <KeyboardIcon color="primary" />
                  </ListItemIcon>
                  <ListItemText
                    primary={shortcut.description}
                    secondary={
                      <Chip
                        label={`${shortcut.ctrl ? 'Ctrl+' : ''}${shortcut.shift ? 'Shift+' : ''}${shortcut.alt ? 'Alt+' : ''}${shortcut.key}`}
                        size="small"
                        color="primary"
                      />
                    }
                  />
                </ListItem>
              ))}
            </List>

            {disabledShortcuts.length > 0 && (
              <>
                <Divider sx={{ my: 2 }} />
                <Typography variant="subtitle2" color="text.secondary" gutterBottom>
                  已禁用快捷键
                </Typography>
                <List>
                  {disabledShortcuts.map((shortcut, index) => (
                    <ListItem key={index} sx={{ opacity: 0.5 }}>
                      <ListItemIcon>
                        <KeyboardIcon color="disabled" />
                      </ListItemIcon>
                      <ListItemText
                        primary={shortcut.description}
                        secondary={
                          <Chip
                            label={`${shortcut.ctrl ? 'Ctrl+' : ''}${shortcut.shift ? 'Shift+' : ''}${shortcut.alt ? 'Alt+' : ''}${shortcut.key}`}
                            size="small"
                            color="default"
                          />
                        }
                      />
                    </ListItem>
                  ))}
                </List>
              </>
            )}
          </CardContent>
        </Card>

        {/* 测试结果 */}
        <Card sx={{ flex: 1, minWidth: 300 }}>
          <CardContent>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Typography variant="h6">
                测试结果
              </Typography>
              <Button size="small" onClick={clearResults}>
                清除
              </Button>
            </Box>

            {testResults.length === 0 ? (
              <Alert severity="info">
                暂无测试结果，请尝试按下快捷键
              </Alert>
            ) : (
              <List>
                {testResults.map((result, index) => (
                  <ListItem key={index}>
                    <ListItemIcon>
                      {result.success ? (
                        <CheckCircleIcon color="success" />
                      ) : (
                        <InfoIcon color="info" />
                      )}
                    </ListItemIcon>
                    <ListItemText
                      primary={result.shortcut}
                      secondary={result.message}
                    />
                  </ListItem>
                ))}
              </List>
            )}

            {triggeredShortcuts.length > 0 && (
              <Box sx={{ mt: 2 }}>
                <Typography variant="subtitle2" color="text.secondary">
                  触发历史：
                </Typography>
                <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mt: 1 }}>
                  {triggeredShortcuts.map((shortcut, index) => (
                    <Chip key={index} label={shortcut} size="small" />
                  ))}
                </Box>
              </Box>
            )}
          </CardContent>
        </Card>
      </Box>
    </Box>
  );
}