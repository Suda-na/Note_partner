import { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import {
  Typography, Paper, TextField, MenuItem, Box, Chip, Tooltip,
  Button, IconButton, InputAdornment, Dialog, DialogTitle, DialogContent,
  DialogActions, Divider, Stack, alpha, useTheme
} from '@mui/material';
import { DataGrid, type GridColDef, type GridRenderCellParams } from '@mui/x-data-grid';
import {
  History, Person, Delete, Edit, DateRange,
  Search as SearchIcon, Clear as ClearIcon, FileDownload as ExportIcon,
  Visibility as ViewIcon, ContentCopy as CopyIcon,
  FilterList as FilterIcon, Refresh
} from '@mui/icons-material';
import { getLogs, exportLogs, getLogStats, type AdminLog, type LogStats } from '../api/logsApi';
import StatsCard from '../components/StatsCard';
import ExportDialog from '../components/ExportDialog';
import { exportToExcel, exportToCsv, type ExportColumn } from '../utils/exportUtils';
import { OPERATION_LABELS, OPERATION_COLOR_MAP, OPERATION_ICON_MAP, TARGET_TYPE_LABELS } from '../utils/constants';
import { useSnackbar } from '../hooks/useSnackbar';

// 使用 logsApi 中的 AdminLog 类型，避免重复定义

// 日期范围预设选项
const dateRangePresets = [
  { label: '今天', value: 'today' },
  { label: '昨天', value: 'yesterday' },
  { label: '最近7天', value: 'last7days' },
  { label: '最近30天', value: 'last30days' },
  { label: '本月', value: 'thisMonth' },
  { label: '上月', value: 'lastMonth' },
];

export default function Logs() {
  const theme = useTheme();
  const [logs, setLogs] = useState<AdminLog[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(20);
  const [operationFilter, setOperationFilter] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 搜索相关状态
  const [keyword, setKeyword] = useState('');
  const [debouncedKeyword, setDebouncedKeyword] = useState('');
  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // 管理员筛选
  const [adminNameFilter, setAdminNameFilter] = useState('');
  const [adminNameDebounced, setAdminNameDebounced] = useState('');

  // IP 地址搜索
  const [ipAddressFilter, setIpAddressFilter] = useState('');
  const [ipAddressDebounced, setIpAddressDebounced] = useState('');

  // 目标类型筛选
  const [targetTypeFilter, setTargetTypeFilter] = useState('');
  
  // 日期范围相关状态
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [datePreset, setDatePreset] = useState('');
  
  // 导出相关状态
  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  
  // 详情查看相关状态
  const [detailDialogOpen, setDetailDialogOpen] = useState(false);
  const [selectedLog, setSelectedLog] = useState<AdminLog | null>(null);

  // 全局日志统计（来自后端，非当前页数据）
  const [logStats, setLogStats] = useState<{ deleteCount: number; updateCount: number; totalLogs: number }>({ deleteCount: 0, updateCount: 0, totalLogs: 0 });

  const { show: showSnackbar } = useSnackbar();

  const hasFilters = operationFilter || debouncedKeyword || startDate || endDate || adminNameFilter || ipAddressFilter || targetTypeFilter;

  // 计算日期范围
  const getDateRange = useCallback((preset: string) => {
    const now = new Date();
    let start = '';
    let end = '';

    switch (preset) {
      case 'today':
        start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString().slice(0, 19);
        end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59).toISOString().slice(0, 19);
        break;
      case 'yesterday': {
        const yesterday = new Date(now);
        yesterday.setDate(yesterday.getDate() - 1);
        start = new Date(yesterday.getFullYear(), yesterday.getMonth(), yesterday.getDate()).toISOString().slice(0, 19);
        end = new Date(yesterday.getFullYear(), yesterday.getMonth(), yesterday.getDate(), 23, 59, 59).toISOString().slice(0, 19);
        break;
      }
      case 'last7days':
        start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 19);
        end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59).toISOString().slice(0, 19);
        break;
      case 'last30days':
        start = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 19);
        end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59).toISOString().slice(0, 19);
        break;
      case 'thisMonth':
        start = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 19);
        end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59).toISOString().slice(0, 19);
        break;
      case 'lastMonth':
        start = new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString().slice(0, 19);
        end = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59).toISOString().slice(0, 19);
        break;
    }

    return { start, end };
  }, []);

  // 处理日期预设选择
  const handleDatePresetChange = useCallback((preset: string) => {
    setDatePreset(preset);
    if (preset) {
      const { start, end } = getDateRange(preset);
      setStartDate(start);
      setEndDate(end);
    } else {
      setStartDate('');
      setEndDate('');
    }
    setPage(0);
  }, [getDateRange]);

  // 处理自定义日期变化
  const handleStartDateChange = useCallback((value: string) => {
    setStartDate(value);
    setDatePreset('');
    setPage(0);
  }, []);

  const handleEndDateChange = useCallback((value: string) => {
    setEndDate(value);
    setDatePreset('');
    setPage(0);
  }, []);

  // 清除日期筛选
  const clearDateFilter = useCallback(() => {
    setStartDate('');
    setEndDate('');
    setDatePreset('');
    setPage(0);
  }, []);

  // 处理搜索（带防抖）
  const handleSearch = useCallback((value: string) => {
    setKeyword(value);
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
    searchTimeoutRef.current = setTimeout(() => {
      setDebouncedKeyword(value);
      setPage(0);
    }, 300);
  }, []);

  // 清除搜索
  const clearSearch = useCallback(() => {
    setKeyword('');
    setDebouncedKeyword('');
    setPage(0);
  }, []);

  // 管理员筛选防抖
  useEffect(() => {
    const t = setTimeout(() => { setAdminNameDebounced(adminNameFilter); setPage(0); }, 300);
    return () => clearTimeout(t);
  }, [adminNameFilter]);

  // IP地址筛选防抖
  useEffect(() => {
    const t = setTimeout(() => { setIpAddressDebounced(ipAddressFilter); setPage(0); }, 300);
    return () => clearTimeout(t);
  }, [ipAddressFilter]);

  // 加载日志数据
  const loadLogs = useCallback(async () => {
    // 取消上一次未完成的请求
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);
    try {
      const res = await getLogs({
        page,
        size: pageSize,
        operation: operationFilter || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        keyword: debouncedKeyword || undefined,
        adminName: adminNameDebounced || undefined,
        ipAddress: ipAddressDebounced || undefined,
        targetType: targetTypeFilter || undefined,
        signal: controller.signal,
      });
      if (!controller.signal.aborted) {
        const data = res.data;
        setLogs(data.content || []);
        setTotal(data.totalElements || 0);
      }
    } catch (err: any) {
      if (controller.signal.aborted) return;
      if (import.meta.env.DEV) {
        console.error('加载操作日志失败', err);
      }
      setError(err.response?.data?.message || '加载操作日志失败，请稍后重试');
      showSnackbar(err.response?.data?.message || '加载操作日志失败，请稍后重试', 'error');
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, [page, pageSize, operationFilter, startDate, endDate, debouncedKeyword, adminNameDebounced, ipAddressDebounced, targetTypeFilter]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  // 获取全局日志统计（仅在挂载时请求一次）
  useEffect(() => {
    getLogStats().then(res => {
      const d: LogStats = res.data;
      setLogStats({ deleteCount: d.deleteCount ?? 0, updateCount: d.updateCount ?? 0, totalLogs: d.totalLogs ?? 0 });
    }).catch(() => {});
  }, []);

  // 清理定时器和请求
  useEffect(() => {
    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
      abortRef.current?.abort();
    };
  }, []);

  // 查看详情
  const handleViewDetail = useCallback((log: AdminLog) => {
    setSelectedLog(log);
    setDetailDialogOpen(true);
  }, []);

  // 复制详情
  const handleCopyDetail = useCallback(() => {
    if (selectedLog) {
      const detailText = `
日志ID: ${selectedLog.id}
操作管理员: ${selectedLog.adminName} (${selectedLog.adminEmail})
操作类型: ${OPERATION_LABELS[selectedLog.operation] || selectedLog.operation}
目标类型: ${selectedLog.targetType}
目标ID: ${selectedLog.targetId}
操作详情: ${selectedLog.detail || '-'}
操作时间: ${selectedLog.createdAt ? new Date(selectedLog.createdAt).toLocaleString() : '-'}
IP地址: ${selectedLog.ipAddress || '-'}
      `.trim();
      
      navigator.clipboard.writeText(detailText).then(() => {
        showSnackbar('日志详情已复制到剪贴板', 'success');
      }).catch(() => {
        showSnackbar('复制失败，请手动复制', 'error');
      });
    }
  }, [selectedLog]);

  // 导出日志
  const handleExport = useCallback(async (options: { format: 'xlsx' | 'csv'; range: 'current' | 'filtered' | 'all'; fields: string[] }) => {
    setExporting(true);
    try {
      let exportData: AdminLog[] = [];
      
      if (options.range === 'current') {
        exportData = logs;
      } else {
        // 获取所有数据（不分页），传递全部筛选条件
        const res = await exportLogs({
          operation: operationFilter || undefined,
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          keyword: debouncedKeyword || undefined,
          adminName: adminNameDebounced || undefined,
          ipAddress: ipAddressDebounced || undefined,
          targetType: targetTypeFilter || undefined,
        });
        exportData = res.data || [];
      }

      // 定义导出列
      const columns: ExportColumn[] = [
        { key: 'id', header: '日志ID' },
        { key: 'adminName', header: '管理员' },
        { key: 'adminEmail', header: '管理员邮箱' },
        { 
          key: 'operation', 
          header: '操作类型',
          formatter: (value: unknown) => OPERATION_LABELS[value as string] || String(value)
        },
        { key: 'targetType', header: '目标类型' },
        { key: 'targetId', header: '目标ID' },
        { key: 'detail', header: '操作详情' },
        { key: 'ipAddress', header: 'IP地址' },
        { 
          key: 'createdAt', 
          header: '操作时间',
          formatter: (value: unknown) => value ? new Date(String(value)).toLocaleString() : ''
        },
      ];

      // 根据选中的字段过滤列
      const filteredColumns = columns.filter(col => options.fields.includes(col.key));

      const filename = `操作日志_${new Date().toISOString().slice(0, 10)}`;

      if (options.format === 'xlsx') {
        exportToExcel(exportData as unknown as Record<string, unknown>[], filteredColumns, filename);
      } else {
        exportToCsv(exportData as unknown as Record<string, unknown>[], filteredColumns, filename);
      }

      showSnackbar(`成功导出 ${exportData.length} 条日志`, 'success');
    } catch (err: any) {
      if (import.meta.env.DEV) {
        console.error('导出日志失败', err);
      }
      showSnackbar('导出日志失败，请稍后重试', 'error');
    } finally {
      setExporting(false);
    }
  }, [logs, operationFilter, startDate, endDate, debouncedKeyword, adminNameDebounced, ipAddressDebounced, targetTypeFilter]);

  // 导出字段配置
  const exportFields = useMemo(() => [
    { key: 'id', label: '日志ID', defaultChecked: true },
    { key: 'adminName', label: '管理员', defaultChecked: true },
    { key: 'adminEmail', label: '管理员邮箱', defaultChecked: false },
    { key: 'operation', label: '操作类型', defaultChecked: true },
    { key: 'targetType', label: '目标类型', defaultChecked: true },
    { key: 'targetId', label: '目标ID', defaultChecked: true },
    { key: 'detail', label: '操作详情', defaultChecked: true },
    { key: 'ipAddress', label: 'IP地址', defaultChecked: false },
    { key: 'createdAt', label: '操作时间', defaultChecked: true },
  ], []);

  const columns: GridColDef[] = useMemo(() => [
    {
      field: 'id',
      headerName: 'ID',
      width: 70,
      renderCell: (params: GridRenderCellParams) => (
        <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.secondary' }}>{params.value}</Typography>
      ),
    },
    {
      field: 'createdAt',
      headerName: '时间',
      width: 180,
      renderCell: (params: GridRenderCellParams) => (
        <Typography variant="body2" color="text.secondary">
          {params.value ? new Date(params.value).toLocaleString() : '-'}
        </Typography>
      ),
    },
    {
      field: 'adminName',
      headerName: '管理员',
      width: 130,
      renderCell: (params: GridRenderCellParams) => (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <Person sx={{ fontSize: 16, color: 'text.secondary' }} />
          <Typography variant="body2" sx={{ fontWeight: 500 }}>{params.value}</Typography>
        </Box>
      ),
    },
    {
      field: 'operation',
      headerName: '操作类型',
      width: 160,
      renderCell: (params: GridRenderCellParams) => {
        const color = OPERATION_COLOR_MAP[params.value] || 'default';
        const IconComponent = OPERATION_ICON_MAP[params.value];
        return (
          <Chip
            label={OPERATION_LABELS[params.value] || params.value}
            size="small"
            color={color}
            variant="filled"
            icon={IconComponent ? <IconComponent sx={{ fontSize: 14 }} /> : undefined}
          />
        );
      },
    },
    {
      field: 'targetType',
      headerName: '目标类型',
      width: 130,
      renderCell: (params: GridRenderCellParams) => (
        <Chip
          label={TARGET_TYPE_LABELS[params.value] || params.value}
          size="small"
          variant="outlined"
        />
      ),
    },
    {
      field: 'targetId',
      headerName: '目标ID',
      width: 90,
      type: 'number',
      renderCell: (params: GridRenderCellParams) => (
        <Typography variant="body2" sx={{ fontWeight: 500 }}>{params.value}</Typography>
      ),
    },
    {
      field: 'detail',
      headerName: '详情',
      width: 250,
      renderCell: (params: GridRenderCellParams) => (
        <Tooltip title={params.value || ''} arrow placement="top">
          <Typography variant="body2" noWrap color="text.secondary" sx={{ cursor: 'default' }}>
            {params.value || '-'}
          </Typography>
        </Tooltip>
      ),
    },
    {
      field: 'actions',
      headerName: '操作',
      width: 80,
      sortable: false,
      renderCell: (params: GridRenderCellParams) => (
        <Tooltip title="查看详情" arrow>
          <IconButton
            size="small"
            onClick={() => handleViewDetail(params.row as AdminLog)}
            sx={{ color: 'primary.main' }}
          >
            <ViewIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      ),
    },
  ], [handleViewDetail]);

  return (
    <Box>
      {/* 页面标题 */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>操作日志</Typography>
        <Button
          variant="contained"
          startIcon={<ExportIcon />}
          onClick={() => setExportDialogOpen(true)}
          disabled={loading || exporting}
          sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 600 }}
        >
          {exporting ? '导出中...' : '导出日志'}
        </Button>
      </Box>

      {/* 统计卡片 */}
      <Box sx={{ display: 'flex', gap: 2, mb: 3, flexWrap: 'wrap' }}>
        <Box sx={{ flex: '1 1 180px', minWidth: 180 }}>
          <StatsCard
            title="总日志数"
            value={total}
            icon={<History />}
            color="#6366f1"
          />
        </Box>
        <Box sx={{ flex: '1 1 180px', minWidth: 180 }}>
          <StatsCard
            title="删除操作"
            value={logStats.deleteCount}
            icon={<Delete />}
            color="#ef4444"
          />
        </Box>
        <Box sx={{ flex: '1 1 180px', minWidth: 180 }}>
          <StatsCard
            title="修改操作"
            value={logStats.updateCount}
            icon={<Edit />}
            color="#3b82f6"
          />
        </Box>
      </Box>

      {/* 筛选栏 */}
      <Paper
        sx={{
          mb: 3,
          borderRadius: 3,
          overflow: 'hidden',
          border: '1px solid',
          borderColor: 'divider',
        }}
        elevation={0}
      >
        {/* 第一行：主搜索 + 快捷筛选 */}
        <Box
          sx={{
            p: 2,
            display: 'flex',
            gap: 1.5,
            flexWrap: 'wrap',
            alignItems: 'center',
            bgcolor: alpha(theme.palette.primary.main, 0.02),
            borderBottom: '1px solid',
            borderColor: 'divider',
          }}
        >
          {/* 主搜索框 */}
          <TextField
            size="small"
            placeholder="搜索管理员、操作类型、详情..."
            value={keyword}
            onChange={(e) => handleSearch(e.target.value)}
            sx={{
              minWidth: 260,
              flex: '1 1 260px',
              '& .MuiOutlinedInput-root': {
                borderRadius: 2.5,
                bgcolor: '#fff',
                transition: 'box-shadow 0.2s, border-color 0.2s',
                '&:hover': {
                  borderColor: 'primary.light',
                  boxShadow: `0 0 0 2px ${alpha(theme.palette.primary.main, 0.12)}`,
                },
                '&.Mui-focused': {
                  borderColor: 'primary.main',
                  boxShadow: `0 0 0 3px ${alpha(theme.palette.primary.main, 0.15)}`,
                  bgcolor: '#fff',
                },
              },
            }}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon sx={{ color: 'text.disabled', fontSize: 20 }} />
                  </InputAdornment>
                ),
                endAdornment: keyword && (
                  <InputAdornment position="end">
                    <IconButton size="small" onClick={clearSearch} sx={{ mr: -0.5 }}>
                      <ClearIcon sx={{ fontSize: 16 }} />
                    </IconButton>
                  </InputAdornment>
                ),
              },
            }}
          />

          {/* 操作类型筛选 */}
          <TextField
            select
            size="small"
            label="操作类型"
            value={operationFilter}
            onChange={(e) => { setOperationFilter(e.target.value); setPage(0); }}
            sx={{
              minWidth: 160,
              '& .MuiOutlinedInput-root': {
                borderRadius: 2.5,
                bgcolor: '#fff',
                transition: 'border-color 0.2s',
                '&:hover': { borderColor: 'primary.light' },
                '&.Mui-focused': { borderColor: 'primary.main', bgcolor: '#fff' },
              },
            }}
          >
            <MenuItem value="">
              <Box component="span" sx={{ color: 'text.secondary', fontStyle: 'italic' }}>全部</Box>
            </MenuItem>
            {Object.entries(OPERATION_LABELS).map(([key, label]) => (
              <MenuItem key={key} value={key}>{label}</MenuItem>
            ))}
          </TextField>

          {/* 目标类型筛选 */}
          <TextField
            select
            size="small"
            label="目标类型"
            value={targetTypeFilter}
            onChange={(e) => { setTargetTypeFilter(e.target.value); setPage(0); }}
            sx={{
              minWidth: 160,
              '& .MuiOutlinedInput-root': {
                borderRadius: 2.5,
                bgcolor: '#fff',
                transition: 'border-color 0.2s',
                '&:hover': { borderColor: 'primary.light' },
                '&.Mui-focused': { borderColor: 'primary.main', bgcolor: '#fff' },
              },
            }}
          >
            <MenuItem value=""><em>全部</em></MenuItem>
            {Object.entries(TARGET_TYPE_LABELS).map(([key, label]) => (
              <MenuItem key={key} value={key}>{label}</MenuItem>
            ))}
          </TextField>

          {/* 筛选状态指示 */}
          {hasFilters && (
            <Chip
              icon={<FilterIcon />}
              label={`已筛选 ${total} 条`}
              size="small"
              color="primary"
              variant="filled"
              sx={{ fontWeight:600, borderRadius: 2, height: 32 }}
            />
          )}
        </Box>

        {/* 第二行：管理员 / IP */}
        <Box sx={{ p: 2, display: 'flex', gap: 1.5, flexWrap: 'wrap', alignItems: 'center' }}>
          {/* 管理员名称 */}
          <TextField
            size="small"
            placeholder="管理员名称..."
            value={adminNameFilter}
            onChange={(e) => setAdminNameFilter(e.target.value)}
            sx={{
              minWidth: 180,
              flex: '1 1 180px',
              '& .MuiOutlinedInput-root': {
                borderRadius: 2.5,
                bgcolor: alpha(theme.palette.grey[50], 0.6),
                transition: 'all 0.2s',
                '&:hover': {
                  bgcolor: '#fff',
                  borderColor: 'primary.light',
                },
                '&.Mui-focused': { bgcolor: '#fff', borderColor: 'primary.main' },
              },
            }}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <Person sx={{ color: 'text.disabled', fontSize: 18 }} />
                  </InputAdornment>
                ),
                endAdornment: adminNameFilter && (
                  <InputAdornment position="end">
                    <IconButton size="small" onClick={() => { setAdminNameFilter(''); setPage(0); }}>
                      <ClearIcon sx={{ fontSize: 16 }} />
                    </IconButton>
                  </InputAdornment>
                ),
              },
            }}
          />

          {/* IP 地址 */}
          <TextField
            size="small"
            placeholder="IP 地址..."
            value={ipAddressFilter}
            onChange={(e) => setIpAddressFilter(e.target.value)}
            sx={{
              minWidth: 180,
              flex: '1 1 180px',
              '& .MuiOutlinedInput-root': {
                borderRadius: 2.5,
                bgcolor: alpha(theme.palette.grey[50], 0.6),
                transition: 'all 0.2s',
                '&:hover': {
                  bgcolor: '#fff',
                  borderColor: 'primary.light',
                },
                '&.Mui-focused': { bgcolor: '#fff', borderColor: 'primary.main' },
              },
            }}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon sx={{ color: 'text.disabled', fontSize: 18 }} />
                  </InputAdornment>
                ),
                endAdornment: ipAddressFilter && (
                  <InputAdornment position="end">
                    <IconButton size="small" onClick={() => { setIpAddressFilter(''); setPage(0); }}>
                      <ClearIcon sx={{ fontSize: 16 }} />
                    </IconButton>
                  </InputAdornment>
                ),
              },
            }}
          />
        </Box>

        {/* 第三行：日期范围（独立一行，避免重叠） */}
        <Box
          sx={{
            p: 2,
            pt: 1.5,
            display: 'flex',
            gap: 1.5,
            flexWrap: 'wrap',
            alignItems: 'center',
            borderTop: '1px dashed',
            borderColor: 'divider',
          }}
        >
          <DateRange sx={{ color: 'text.disabled', fontSize: 20, mr: 0.5 }} />
          <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 500, mr: 0.5 }}>日期范围：</Typography>

          {/* 日期范围预设 */}
          <TextField
            select
            size="small"
            value={datePreset}
            onChange={(e) => handleDatePresetChange(e.target.value)}
            sx={{
              minWidth: 120,
              '& .MuiOutlinedInput-root': {
                borderRadius: 2.5,
                bgcolor: alpha(theme.palette.grey[50], 0.6),
                transition: 'all 0.2s',
                '&:hover': { bgcolor: '#fff', borderColor: 'primary.light' },
                '&.Mui-focused': { bgcolor: '#fff', borderColor: 'primary.main' },
              },
            }}
          >
            <MenuItem value="">不限</MenuItem>
            {dateRangePresets.map((preset) => (
              <MenuItem key={preset.value} value={preset.value}>{preset.label}</MenuItem>
            ))}
          </TextField>

          <Typography variant="body2" color="text.disabled" sx={{ mx: 0.5 }}>/</Typography>

          {/* 开始日期 */}
          <TextField
            size="small"
            type="datetime-local"
            value={startDate}
            onChange={(e) => handleStartDateChange(e.target.value)}
            placeholder="--/-- --:--"
            sx={{
              width: 220,
              '& .MuiOutlinedInput-root': {
                borderRadius: 2.5,
                bgcolor: alpha(theme.palette.grey[50], 0.6),
                transition: 'all 0.2s',
                '&:hover': { bgcolor: '#fff', borderColor: 'primary.light' },
                '&.Mui-focused': { bgcolor: '#fff', borderColor: 'primary.main' },
                // 修复 datetime-local 占位符重叠问题
                '& input[type="datetime-local"]::-webkit-calendar-picker-indicator': {
                  marginRight: -4,
                  cursor: 'pointer',
                },
              },
            }}
            slotProps={{
              input: {
                startAdornment: startDate ? undefined : (
                  <InputAdornment position="start" sx={{ color: 'text.disabled', fontSize: '0.85em', pointerEvents: 'none' }}>
                    开始
                  </InputAdornment>
                ),
              },
            }}
          />

          <Typography variant="body2" color="text.disabled" sx={{ mx: 0.5 }}>~</Typography>

          {/* 结束日期 */}
          <TextField
            size="small"
            type="datetime-local"
            value={endDate}
            onChange={(e) => handleEndDateChange(e.target.value)}
            placeholder="--/-- --:--"
            sx={{
              width: 220,
              '& .MuiOutlinedInput-root': {
                borderRadius: 2.5,
                bgcolor: alpha(theme.palette.grey[50], 0.6),
                transition: 'all 0.2s',
                '&:hover': { bgcolor: '#fff', borderColor: 'primary.light' },
                '&.Mui-focused': { bgcolor: '#fff', borderColor: 'primary.main' },
                // 修复 datetime-local 占位符重叠问题
                '& input[type="datetime-local"]::-webkit-calendar-picker-indicator': {
                  marginRight: -4,
                  cursor: 'pointer',
                },
              },
            }}
            slotProps={{
              input: {
                startAdornment: endDate ? undefined : (
                  <InputAdornment position="start" sx={{ color: 'text.disabled', fontSize: '0.85em', pointerEvents: 'none' }}>
                    结束
                  </InputAdornment>
                ),
              },
            }}
          />

          {/* 清除日期按钮 */}
          {(startDate || endDate || datePreset) && (
            <Button
              size="small"
              variant="outlined"
              onClick={clearDateFilter}
              startIcon={<ClearIcon />}
              sx={{
                borderRadius: 2.5,
                textTransform: 'none',
                fontWeight: 500,
                borderColor: 'divider',
                color: 'text.secondary',
                '&:hover': { borderColor: 'error.main', color: 'error.main', bgcolor: alpha('#ef4444', 0.04) },
              }}
            >
              清除
            </Button>
          )}
        </Box>
      </Paper>

      {/* 数据表格 */}
      <Paper elevation={0} variant="outlined" sx={{ overflow: 'hidden' }}>
        <DataGrid
          rows={logs}
          columns={columns}
          loading={loading}
          rowCount={total}
          paginationMode="server"
          paginationModel={{ page, pageSize }}
          onPaginationModelChange={(model) => {
            setPage(model.page);
            setPageSize(model.pageSize);
          }}
          pageSizeOptions={[10, 20, 50]}
          disableRowSelectionOnClick
          autoHeight
          sx={{
            border: 'none',
            '& .MuiDataGrid-columnHeaders': {
              bgcolor: 'action.hover',
              borderBottom: '2px solid',
              borderColor: 'divider',
              '& .MuiDataGrid-columnHeaderTitle': {
                fontWeight: 700,
                color: 'text.primary',
              },
            },
            '& .MuiDataGrid-row': {
              '&:nth-of-type(even)': {
                bgcolor: 'action.hover',
              },
              '&:hover': {
                bgcolor: 'action.selected',
              },
            },
            '& .MuiDataGrid-cell': {
              borderColor: 'divider',
            },
            '& .MuiDataGrid-footerContainer': {
              borderTop: '1px solid',
              borderColor: 'divider',
            },
          }}
          slots={{
            noRowsOverlay: () => (
              <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', py: 6 }}>
                <History sx={{ fontSize: 64, color: error ? 'error.main' : 'grey.300', mb: 1 }} />
                {error ? (
                  <>
                    <Typography variant="body1" color="error.main">加载失败</Typography>
                    <Typography variant="body2" color="text.disabled" sx={{ mb: 2 }}>{error}</Typography>
                    <Button variant="outlined" startIcon={<Refresh />} onClick={loadLogs} size="small" sx={{ borderRadius: 2 }}>重试</Button>
                  </>
                ) : hasFilters ? (
                  <>
                    <Typography variant="body1" color="text.secondary">没有匹配的日志</Typography>
                    <Typography variant="body2" color="text.disabled">尝试调整筛选条件</Typography>
                  </>
                ) : (
                  <>
                    <Typography variant="body1" color="text.secondary">暂无日志数据</Typography>
                    <Typography variant="body2" color="text.disabled">系统操作日志将在此显示</Typography>
                  </>
                )}
              </Box>
            ),
          }}
        />
      </Paper>

      {/* 导出对话框*/}
      <ExportDialog
        open={exportDialogOpen}
        onClose={() => setExportDialogOpen(false)}
        onExport={handleExport}
        title="导出操作日志"
        fields={exportFields}
        totalCount={total}
        currentPageSize={pageSize}
      />

      {/* 日志详情对话框*/}
      <Dialog
        open={detailDialogOpen}
        onClose={() => setDetailDialogOpen(false)}
        maxWidth="md"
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
        {/* 顶部装饰条*/}
        <Box
          sx={{
            height: 4,
            background: `linear-gradient(90deg, ${theme.palette.primary.main}, ${theme.palette.primary.light})`,
          }}
        />

        <DialogTitle component="div" sx={{ display: 'flex', alignItems: 'center', gap: 1.5, pb: 1 }}>
          <Box
            sx={{
              width: 40,
              height: 40,
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: alpha(theme.palette.primary.main, 0.1),
            }}
          >
            <History sx={{ color: 'primary.main', fontSize: 22 }} />
          </Box>
          <Typography variant="h6" sx={{ fontWeight: 700, flex: 1 }}>日志详情</Typography>
          <Chip
            label={`ID: ${selectedLog?.id}`}
            size="small"
            color="primary"
            variant="outlined"
          />
        </DialogTitle>

        <DialogContent sx={{ pt: 2 }}>
          {selectedLog && (
            <Stack spacing={2}>
              {/* 基本信息 */}
              <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
                <Box>
                  <Typography variant="caption" color="text.secondary" sx={{ mb: 0.5, display: 'block' }}>
                    操作管理员
                  </Typography>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Person sx={{ fontSize: 18, color: 'text.secondary' }} />
                    <Typography variant="body1" sx={{ fontWeight: 500 }}>
                      {selectedLog.adminName}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      ({selectedLog.adminEmail})
                    </Typography>
                  </Box>
                </Box>

                <Box>
                  <Typography variant="caption" color="text.secondary" sx={{ mb: 0.5, display: 'block' }}>
                    操作类型
                  </Typography>
                  <Chip
                    label={OPERATION_LABELS[selectedLog.operation] || selectedLog.operation}
                    size="small"
                    color={OPERATION_COLOR_MAP[selectedLog.operation] || 'default'}
                    variant="filled"
                    icon={(() => { const Ic = OPERATION_ICON_MAP[selectedLog.operation]; return Ic ? <Ic sx={{ fontSize: 14 }} /> : undefined; })()}
                  />
                </Box>

                <Box>
                  <Typography variant="caption" color="text.secondary" sx={{ mb: 0.5, display: 'block' }}>
                    操作目标
                  </Typography>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Chip label={TARGET_TYPE_LABELS[selectedLog?.targetType ?? ''] || selectedLog?.targetType} size="small" variant="outlined" />
                    {selectedLog.targetId && (
                      <Typography variant="body2" color="text.secondary">
                        ID: {selectedLog.targetId}
                      </Typography>
                    )}
                  </Box>
                </Box>

                <Box>
                  <Typography variant="caption" color="text.secondary" sx={{ mb: 0.5, display: 'block' }}>
                    操作时间
                  </Typography>
                  <Typography variant="body1">
                    {selectedLog.createdAt ? new Date(selectedLog.createdAt).toLocaleString() : '-'}
                  </Typography>
                </Box>

                <Box>
                  <Typography variant="caption" color="text.secondary" sx={{ mb: 0.5, display: 'block' }}>
                    IP地址
                  </Typography>
                  <Typography variant="body1">
                    {selectedLog.ipAddress || '-'}
                  </Typography>
                </Box>
              </Box>

              <Divider />

              {/* 操作详情 */}
              <Box>
                <Typography variant="caption" color="text.secondary" sx={{ mb: 1, display: 'block' }}>
                  详细操作内容
                </Typography>
                <Paper
                  variant="outlined"
                  sx={{
                    p: 2,
                    backgroundColor: 'grey.50',
                    borderRadius: 2,
                    maxHeight: 200,
                    overflow: 'auto',
                  }}
                >
                  <Typography
                    variant="body2"
                    sx={{
                      fontFamily: 'monospace',
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-word',
                    }}
                  >
                    {selectedLog.detail || '无详细信息'}
                  </Typography>
                </Paper>
              </Box>
            </Stack>
          )}
        </DialogContent>

        <DialogActions sx={{ px: 3, pb: 3, pt: 1, gap: 1 }}>
          <Button
            onClick={handleCopyDetail}
            startIcon={<CopyIcon />}
            sx={{
              borderRadius: 2,
              px: 3,
              textTransform: 'none',
              fontWeight: 600,
              color: 'text.secondary',
            }}
          >
            复制详情
          </Button>
          <Button
            onClick={() => setDetailDialogOpen(false)}
            variant="contained"
            sx={{
              borderRadius: 2,
              px: 3,
              textTransform: 'none',
              fontWeight: 600,
              minWidth: 100,
            }}
          >
            关闭
          </Button>
        </DialogActions>
      </Dialog>

    </Box>
  );
}