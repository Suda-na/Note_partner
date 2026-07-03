import React, { useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Stack,
  Typography,
} from '@mui/material';
import {
  Error as ErrorIcon,
  Warning as WarningIcon,
  Info as InfoIcon,
  CheckCircle as SuccessIcon,
  BugReport as BugReportIcon,
} from '@mui/icons-material';
import { useToast } from '../contexts/ToastContext';
import { useErrorHandler } from '../hooks/useErrorHandler';
import { useSearchQuery } from '../hooks/useSearchQuery';
import { errorLogger } from '../utility/errorLogger';

const ErrorHandlingExample: React.FC = () => {
  const { success, error, warning, info } = useToast();
  const { handleError, handleApiError, handleValidationError } = useErrorHandler();
  const { searchQuery, updateSearchQuery, addToHistory } = useSearchQuery();
  const [showLogs, setShowLogs] = useState(false);

  const handleTestToast = () => {
    success('操作成功！');
  };

  const handleTestError = () => {
    error('这是一个错误消息');
  };

  const handleTestWarning = () => {
    warning('这是一个警告消息');
  };

  const handleTestInfo = () => {
    info('这是一个信息消息');
  };

  const handleTestApiError = () => {
    const mockError = {
      status: 400,
      data: {
        message: '请求参数错误',
        errorCode: 'VALIDATION_ERROR',
      },
    };
    handleApiError(mockError, '/api/test');
  };

  const handleTestValidationError = () => {
    handleValidationError('用户名不能为空');
  };

  const handleTestNetworkError = () => {
    handleError(new Error('网络连接失败'), {
      customMessage: '网络连接失败，请检查网络设置',
    });
  };

  const handleTestSearch = () => {
    const query = '测试搜索';
    updateSearchQuery(query);
    addToHistory(query);
  };

  const handleViewLogs = () => {
    setShowLogs(!showLogs);
  };

  const stats = errorLogger.getStats();

  return (
    <Card sx={{ maxWidth: 800, mx: 'auto', mt: 4 }}>
      <CardContent>
        <Typography variant="h5" gutterBottom>
          错误处理和状态管理示例
        </Typography>
        
        <Typography variant="body2" color="text.secondary" paragraph>
          这个示例展示了统一的错误处理机制和状态管理策略。
        </Typography>

        {/* Toast通知示例 */}
        <Box sx={{ mb: 3 }}>
          <Typography variant="h6" gutterBottom>
            Toast通知示例
          </Typography>
          <Stack direction="row" spacing={1} flexWrap="wrap">
            <Button
              variant="outlined"
              startIcon={<SuccessIcon />}
              onClick={handleTestToast}
              color="success"
            >
              成功消息
            </Button>
            <Button
              variant="outlined"
              startIcon={<ErrorIcon />}
              onClick={handleTestError}
              color="error"
            >
              错误消息
            </Button>
            <Button
              variant="outlined"
              startIcon={<WarningIcon />}
              onClick={handleTestWarning}
              color="warning"
            >
              警告消息
            </Button>
            <Button
              variant="outlined"
              startIcon={<InfoIcon />}
              onClick={handleTestInfo}
              color="info"
            >
              信息消息
            </Button>
          </Stack>
        </Box>

        {/* 错误处理示例 */}
        <Box sx={{ mb: 3 }}>
          <Typography variant="h6" gutterBottom>
            错误处理示例
          </Typography>
          <Stack direction="row" spacing={1} flexWrap="wrap">
            <Button
              variant="outlined"
              startIcon={<BugReportIcon />}
              onClick={handleTestApiError}
            >
              API错误
            </Button>
            <Button
              variant="outlined"
              startIcon={<WarningIcon />}
              onClick={handleTestValidationError}
            >
              验证错误
            </Button>
            <Button
              variant="outlined"
              startIcon={<ErrorIcon />}
              onClick={handleTestNetworkError}
            >
              网络错误
            </Button>
          </Stack>
        </Box>

        {/* 状态管理示例 */}
        <Box sx={{ mb: 3 }}>
          <Typography variant="h6" gutterBottom>
            状态管理示例
          </Typography>
          <Stack direction="row" spacing={1} alignItems="center">
            <Button variant="outlined" onClick={handleTestSearch}>
              测试搜索
            </Button>
            <Typography variant="body2" color="text.secondary">
              当前搜索: {searchQuery || '无'}
            </Typography>
          </Stack>
        </Box>

        {/* 错误日志统计 */}
        <Box sx={{ mb: 3 }}>
          <Typography variant="h6" gutterBottom>
            错误日志统计
          </Typography>
          <Stack direction="row" spacing={1} flexWrap="wrap">
            <Chip label={`总错误: ${stats.total}`} color="primary" variant="outlined" />
            <Chip label={`24小时内: ${stats.last24Hours}`} color="secondary" variant="outlined" />
            <Button variant="outlined" size="small" onClick={handleViewLogs}>
              {showLogs ? '隐藏日志' : '查看日志'}
            </Button>
          </Stack>
          
          {showLogs && (
            <Box sx={{ mt: 2, p: 2, bgcolor: 'grey.100', borderRadius: 1 }}>
              <Typography variant="subtitle2" gutterBottom>
                最近错误日志:
              </Typography>
              {errorLogger.getLogs().slice(-5).map((log) => (
                <Box key={log.id} sx={{ mb: 1, p: 1, bgcolor: 'white', borderRadius: 1 }}>
                  <Typography variant="caption" color="text.secondary">
                    {new Date(log.timestamp).toLocaleString('zh-CN')}
                  </Typography>
                  <Typography variant="body2">
                    [{log.type.toUpperCase()}] {log.message}
                  </Typography>
                </Box>
              ))}
              {errorLogger.getLogs().length === 0 && (
                <Typography variant="body2" color="text.secondary">
                  暂无错误日志
                </Typography>
              )}
            </Box>
          )}
        </Box>

        {/* 说明 */}
        <Box sx={{ p: 2, bgcolor: 'grey.50', borderRadius: 1 }}>
          <Typography variant="subtitle2" gutterBottom>
            实现说明:
          </Typography>
          <ul style={{ margin: 0, paddingLeft: 20 }}>
            <li>统一使用RTK Query管理服务端状态</li>
            <li>使用createSlice管理客户端状态（搜索、UI状态等）</li>
            <li>使用ToastContext显示用户友好的错误消息</li>
            <li>使用useErrorHandler统一处理各种错误类型</li>
            <li>使用errorLogger记录错误日志并支持导出</li>
            <li>全局ErrorBoundary捕获组件渲染错误</li>
            <li>GlobalErrorHandler处理未捕获的Promise rejection</li>
          </ul>
        </Box>
      </CardContent>
    </Card>
  );
};

export default ErrorHandlingExample;