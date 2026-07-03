import React, { useState, useEffect } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  Typography,
} from '@mui/material';
import {
  Close as CloseIcon,
  Delete as DeleteIcon,
  Download as DownloadIcon,
  Refresh as RefreshIcon,
  BugReport as BugReportIcon,
} from '@mui/icons-material';
import { errorLogger, ErrorLogEntry } from '../utility/errorLogger';
import zhCN from '../i18n/zh-CN';

interface ErrorLogViewerProps {
  open: boolean;
  onClose: () => void;
}

const ErrorLogViewer: React.FC<ErrorLogViewerProps> = ({ open, onClose }) => {
  const [logs, setLogs] = useState<ErrorLogEntry[]>([]);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [stats, setStats] = useState(errorLogger.getStats());

  useEffect(() => {
    if (open) {
      setLogs(errorLogger.getLogs());
      setStats(errorLogger.getStats());
    }
  }, [open]);

  useEffect(() => {
    const unsubscribe = errorLogger.subscribe((updatedLogs) => {
      setLogs(updatedLogs);
      setStats(errorLogger.getStats());
    });
    return unsubscribe;
  }, []);

  const handleRefresh = () => {
    setLogs(errorLogger.getLogs());
    setStats(errorLogger.getStats());
  };

  const handleClear = () => {
    errorLogger.clearLogs();
    setLogs([]);
    setStats(errorLogger.getStats());
  };

  const handleExport = () => {
    const data = errorLogger.exportLogs();
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `error-logs-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleChangePage = (event: unknown, newPage: number) => {
    setPage(newPage);
  };

  const handleChangeRowsPerPage = (event: React.ChangeEvent<HTMLInputElement>) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
  };

  const getSeverityColor = (severity: ErrorLogEntry['severity']) => {
    switch (severity) {
      case 'low':
        return 'info';
      case 'medium':
        return 'warning';
      case 'high':
        return 'error';
      case 'critical':
        return 'error';
      default:
        return 'default';
    }
  };

  const getTypeLabel = (type: ErrorLogEntry['type']) => {
    switch (type) {
      case 'api':
        return zhCN.errorLog.api;
      case 'component':
        return zhCN.errorLog.component;
      case 'network':
        return zhCN.errorLog.network;
      case 'unknown':
        return zhCN.errorLog.unknown;
      default:
        return type;
    }
  };

  const formatTimestamp = (timestamp: number) => {
    return new Date(timestamp).toLocaleString('zh-CN');
  };

  const paginatedLogs = logs.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="lg"
      fullWidth
      PaperProps={{
        sx: { minHeight: '80vh' },
      }}
    >
      <DialogTitle>
        <Box display="flex" alignItems="center" justifyContent="space-between">
          <Box display="flex" alignItems="center" gap={1}>
            <BugReportIcon />
            <Typography variant="h6">{zhCN.errorLog.title}</Typography>
          </Box>
          <IconButton onClick={onClose}>
            <CloseIcon />
          </IconButton>
        </Box>
      </DialogTitle>

      <DialogContent>
        {/* 统计信息 */}
        <Card sx={{ mb: 2 }}>
          <CardContent>
            <Typography variant="subtitle1" gutterBottom>
              {zhCN.errorLog.stats}
            </Typography>
            <Stack direction="row" spacing={2} flexWrap="wrap">
              <Chip
                label={`${zhCN.errorLog.total}: ${stats.total}`}
                color="primary"
                variant="outlined"
              />
              <Chip
                label={`${zhCN.errorLog.last24Hours}: ${stats.last24Hours}`}
                color="secondary"
                variant="outlined"
              />
              {Object.entries(stats.byType).map(([type, count]) => (
                <Chip
                  key={type}
                  label={`${getTypeLabel(type as ErrorLogEntry['type'])}: ${count}`}
                  variant="outlined"
                />
              ))}
            </Stack>
          </CardContent>
        </Card>

        {/* 操作按钮 */}
        <Box display="flex" gap={1} mb={2}>
          <Button
            startIcon={<RefreshIcon />}
            onClick={handleRefresh}
            variant="outlined"
            size="small"
          >
            {zhCN.retry}
          </Button>
          <Button
            startIcon={<DownloadIcon />}
            onClick={handleExport}
            variant="outlined"
            size="small"
            disabled={logs.length === 0}
          >
            {zhCN.errorLog.export}
          </Button>
          <Button
            startIcon={<DeleteIcon />}
            onClick={handleClear}
            variant="outlined"
            color="error"
            size="small"
            disabled={logs.length === 0}
          >
            {zhCN.errorLog.clear}
          </Button>
        </Box>

        {/* 日志表格 */}
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>时间</TableCell>
                <TableCell>类型</TableCell>
                <TableCell>严重程度</TableCell>
                <TableCell>消息</TableCell>
                <TableCell>错误码</TableCell>
                <TableCell>URL</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {paginatedLogs.map((log) => (
                <TableRow key={log.id} hover>
                  <TableCell>
                    <Typography variant="caption">
                      {formatTimestamp(log.timestamp)}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={getTypeLabel(log.type)}
                      size="small"
                      variant="outlined"
                    />
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={log.severity}
                      size="small"
                      color={getSeverityColor(log.severity)}
                    />
                  </TableCell>
                  <TableCell>
                    <Typography
                      variant="body2"
                      sx={{
                        maxWidth: 300,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {log.message}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="caption" color="text.secondary">
                      {log.code || '-'}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{
                        maxWidth: 150,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        display: 'block',
                      }}
                    >
                      {log.url || '-'}
                    </Typography>
                  </TableCell>
                </TableRow>
              ))}
              {paginatedLogs.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} align="center">
                    <Typography variant="body2" color="text.secondary" py={2}>
                      暂无错误日志
                    </Typography>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>

        <TablePagination
          rowsPerPageOptions={[5, 10, 25]}
          component="div"
          count={logs.length}
          rowsPerPage={rowsPerPage}
          page={page}
          onPageChange={handleChangePage}
          onRowsPerPageChange={handleChangeRowsPerPage}
          labelRowsPerPage="每页行数"
        />
      </DialogContent>

      <DialogActions>
        <Button onClick={onClose}>{zhCN.close}</Button>
      </DialogActions>
    </Dialog>
  );
};

export default ErrorLogViewer;