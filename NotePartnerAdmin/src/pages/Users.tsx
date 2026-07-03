import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Typography, Paper, TextField, MenuItem, Box, Chip, IconButton, Tooltip,
  Dialog, DialogTitle, DialogContent, DialogActions, Button,
  InputAdornment, Card, CardContent, Stack, Avatar, Checkbox, Divider
} from '@mui/material';
import { DataGrid, type GridColDef, type GridRenderCellParams, type GridRowSelectionModel } from '@mui/x-data-grid';
import { Edit, Block, CheckCircle, Delete, Search, People, PersonOff, AdminPanelSettings, FileDownload, ToggleOn, ToggleOff, DeleteSweep, Refresh } from '@mui/icons-material';
import { getUsers, updateUserRole, updateUserStatus, deleteUser, getAllUsers, batchUpdateUserStatus, batchDeleteUsers, approveUser, rejectUser, getUserStats } from '../api/usersApi';
import ConfirmDialog from '../components/ConfirmDialog';
import ExportDialog, { type ExportOptions, type ExportField } from '../components/ExportDialog';
import { exportToExcel, exportToCsv, formatRole, formatStatus, formatDate, type ExportColumn } from '../utils/exportUtils';
import { useSelector } from 'react-redux';
import type { RootState } from '../redux/store';
import { sanitizeSearchQuery } from '../utils/inputSanitizer';
import { ROLE_CHIP_MAP, STATUS_MAP } from '../utils/constants';
import { useSnackbar } from '../hooks/useSnackbar';
import { getAvatarUrl } from '../utils/avatarUtils';

interface UserRow {
  id: number;
  fullName: string;
  email: string;
  role: string;
  status: string;
  noteCount: number;
  labelCount: number;
  profilePicture?: string;
  createdAt: string;
}

export default function Users() {
  const navigate = useNavigate();
  const { user: currentUser } = useSelector((state: RootState) => state.auth);
  const [users, setUsers] = useState<UserRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [keyword, setKeyword] = useState('');
  const [debouncedKeyword, setDebouncedKeyword] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<{
    type: string;
    userId: number;
    payload?: string;
    title: string;
    message: string;
  } | null>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  const [roleDialogOpen, setRoleDialogOpen] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState<number>(0);
  const [selectedRole, setSelectedRole] = useState('');

  const { show: showSnackbar } = useSnackbar();

  // 拒绝对话框相关状态
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [rejectUserId, setRejectUserId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  // 导出相关状态
  const [exportDialogOpen, setExportDialogOpen] = useState(false);

  // 批量操作相关状态
  const [selectedUserIds, setSelectedUserIds] = useState<Set<number>>(new Set());
  const [batchConfirmOpen, setBatchConfirmOpen] = useState(false);
  const [batchAction, setBatchAction] = useState<{
    type: 'enable' | 'disable' | 'delete';
    title: string;
    message: string;
  } | null>(null);
  const [batchLoading, setBatchLoading] = useState(false);

  // 搜索防抖：300ms延迟，带输入清理
  useEffect(() => {
    const timer = setTimeout(() => {
      // 清理搜索查询，防止XSS
      const sanitizedKeyword = sanitizeSearchQuery(keyword);
      setDebouncedKeyword(sanitizedKeyword);
      setPage(0); // 重置分页
    }, 300);
    return () => clearTimeout(timer);
  }, [keyword]);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getUsers({
        page,
        size: pageSize,
        keyword: debouncedKeyword || undefined,
        status: statusFilter || undefined,
        role: roleFilter || undefined,
        sortBy,
        sortOrder,
      });
      const data = res.data;
      const rows: UserRow[] = (data.content || []).map((u) => ({
        id: u.id,
        fullName: u.fullName || u.username || '',
        email: u.email || '',
        role: u.role,
        status: u.status,
        noteCount: u.noteCount ?? 0,
        labelCount: u.labelCount ?? 0,
        profilePicture: u.profilePicture || u.avatar,
        createdAt: u.createdAt || '',
      }));
      setUsers(rows);
      setTotal(data.totalElements || 0);
    } catch (err: any) {
      if (import.meta.env.DEV) {
        console.error('加载用户列表失败', err);
      }
      let errorMsg = '加载用户列表失败，请稍后重试';
      if (err.errorCode === 'PERMISSION_DENIED' || err.response?.status === 403) {
        errorMsg = '权限不足，无法访问用户管理';
      } else if (err.errorCode === 'AUTH_FAILED' || err.response?.status === 401) {
        errorMsg = '登录已过期，请重新登录';
      } else {
        errorMsg = err.userMessage || err.response?.data?.message || '加载用户列表失败，请稍后重试';
      }
      setError(errorMsg);
      showSnackbar(errorMsg, 'error');
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, debouncedKeyword, statusFilter, roleFilter, sortBy, sortOrder]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleStatusToggle = (userId: number, currentStatus: string) => {
    const newStatus = currentStatus === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    setConfirmAction({
      type: 'status',
      userId,
      payload: newStatus,
      title: newStatus === 'INACTIVE' ? '确认禁用用户' : '确认启用用户',
      message: `确定要${newStatus === 'INACTIVE' ? '禁用' : '启用'}此用户吗？`,
    });
    setConfirmOpen(true);
  };

  const handleDelete = (userId: number) => {
    setConfirmAction({
      type: 'delete',
      userId,
      title: '确认删除用户',
      message: '删除后不可恢复，确定要删除此用户吗？',
    });
    setConfirmOpen(true);
  };

  const handleApprove = async (userId: number) => {
    try {
      await approveUser(userId);
      showSnackbar('用户已批准', 'success');
      loadUsers();
    } catch (err: any) {
      if (err.errorCode === 'PERMISSION_DENIED' || err.response?.status === 403) {
        showSnackbar('权限不足，只有管理员可以审批用户', 'error');
      } else {
        showSnackbar(err.userMessage || err.response?.data?.message || '审批失败', 'error');
      }
    }
  };

  const handleReject = (userId: number) => {
    setRejectDialogOpen(true);
    setRejectUserId(userId);
    setRejectReason('');
  };

  const handleRejectSubmit = async () => {
    if (!rejectUserId || !rejectReason.trim()) return;
    try {
      await rejectUser(rejectUserId, rejectReason);
      showSnackbar('用户已拒绝', 'success');
      setRejectDialogOpen(false);
      setRejectUserId(null);
      setRejectReason('');
      loadUsers();
    } catch (err: any) {
      if (err.errorCode === 'PERMISSION_DENIED' || err.response?.status === 403) {
        showSnackbar('权限不足，只有管理员可以审批用户', 'error');
      } else {
        showSnackbar(err.userMessage || err.response?.data?.message || '拒绝失败', 'error');
      }
    }
  };

  const handleRoleChange = (userId: number, currentRole: string) => {
    setSelectedUserId(userId);
    setSelectedRole(currentRole);
    setRoleDialogOpen(true);
  };

  const handleRoleSubmit = async () => {
    try {
      await updateUserRole(selectedUserId, selectedRole);
      setRoleDialogOpen(false);
      showSnackbar('角色修改成功', 'success');
      loadUsers();
    } catch (err: any) {
      // 处理权限错误
      if (err.errorCode === 'PERMISSION_DENIED' || err.response?.status === 403) {
        showSnackbar('权限不足，只有超级管理员可以修改用户角色', 'error');
      } else if (err.errorCode === 'AUTH_FAILED' || err.response?.status === 401) {
        showSnackbar('登录已过期，请重新登录', 'error');
      } else {
        showSnackbar(err.userMessage || err.response?.data?.message || '修改角色失败', 'error');
      }
    }
  };

  const handleConfirm = async () => {
    if (!confirmAction) return;
    setConfirmLoading(true);
    try {
      if (confirmAction.type === 'status') {
        await updateUserStatus(confirmAction.userId, confirmAction.payload!);
        showSnackbar('状态更新成功', 'success');
      } else if (confirmAction.type === 'delete') {
        await deleteUser(confirmAction.userId);
        showSnackbar('用户已删除', 'success');
      }
      loadUsers();
    } catch (err: any) {
      // 处理权限错误
      if (err.errorCode === 'PERMISSION_DENIED' || err.response?.status === 403) {
        const action = confirmAction.type === 'delete' ? '删除用户' : '修改用户状态';
        showSnackbar(`权限不足，只有超级管理员可以${action}`, 'error');
      } else if (err.errorCode === 'AUTH_FAILED' || err.response?.status === 401) {
        showSnackbar('登录已过期，请重新登录', 'error');
      } else {
        showSnackbar(err.userMessage || err.response?.data?.message || '操作失败', 'error');
      }
    } finally {
      setConfirmLoading(false);
      setConfirmOpen(false);
      setConfirmAction(null);
    }
  };

  // 全局统计（从后端获取）
  const [userStats, setUserStats] = useState<{ activeUsers: number; adminUsers: number; inactiveUsers: number }>({ activeUsers: 0, adminUsers: 0, inactiveUsers: 0 });

  useEffect(() => {
    getUserStats().then(res => {
      const d = res.data as { activeUsers?: number; adminUsers?: number; inactiveUsers?: number };
      setUserStats({ activeUsers: d.activeUsers || 0, adminUsers: d.adminUsers || 0, inactiveUsers: d.inactiveUsers || 0 });
    }).catch(() => {});
  }, [users]); // 用户列表变化时刷新统计

  // 导出字段配置
  const exportFields: ExportField[] = [
    { key: 'id', label: 'ID', defaultChecked: true },
    { key: 'fullName', label: '姓名', defaultChecked: true },
    { key: 'email', label: '邮箱', defaultChecked: true },
    { key: 'role', label: '角色', defaultChecked: true },
    { key: 'status', label: '状态', defaultChecked: true },
    { key: 'noteCount', label: '笔记数', defaultChecked: true },
    { key: 'labelCount', label: '标签数', defaultChecked: true },
    { key: 'createdAt', label: '注册时间', defaultChecked: true },
  ];

  // 导出列配置（定义导出时的列头和格式化）
  const exportColumns: ExportColumn[] = [
    { key: 'id', header: 'ID' },
    { key: 'fullName', header: '姓名' },
    { key: 'email', header: '邮箱' },
    { key: 'role', header: '角色', formatter: (value) => formatRole(value as string) },
    { key: 'status', header: '状态', formatter: (value) => formatStatus(value as string) },
    { key: 'noteCount', header: '笔记数', formatter: (v) => String(v ?? 0) },
    { key: 'labelCount', header: '标签数', formatter: (v) => String(v ?? 0) },
    { key: 'createdAt', header: '注册时间', formatter: (value) => formatDate(value as string | null | undefined) },
  ];

  // 处理导出
  const handleExport = async (options: ExportOptions) => {
    try {
      let exportData: UserRow[] = [];

      if (options.range === 'current') {
        // 当前页数据
        exportData = users;
      } else {
        // 获取全部或筛选后的数据
        const params: Record<string, any> = {};
        if (options.range === 'filtered') {
          if (debouncedKeyword) params.keyword = debouncedKeyword;
          if (statusFilter) params.status = statusFilter;
          if (roleFilter) params.role = roleFilter;
        }
        if (sortBy) params.sortBy = sortBy;
        if (sortOrder) params.sortOrder = sortOrder;

        // 3.6: getAllUsers 现在直接返回 AdminUser[] 数组
        const allUsers = await getAllUsers(params);
        exportData = (allUsers || []).map((u) => ({
          id: u.id,
          fullName: u.fullName || u.username || '',
          email: u.email || '',
          role: u.role,
          status: u.status,
          noteCount: u.noteCount ?? 0,
          labelCount: u.labelCount ?? 0,
          profilePicture: u.profilePicture || u.avatar,
          createdAt: u.createdAt || '',
        }));
      }

      if (exportData.length === 0) {
        showSnackbar('没有可导出的数据', 'error');
        throw new Error('No data');
      }

      // 过滤选中的列
      const selectedColumns = exportColumns.filter(col => options.fields.includes(col.key));

      // 生成文件名
      const timestamp = new Date().toISOString().slice(0, 10);
      const filename = `用户数据_${timestamp}`;

      // 执行导出
      const exportRows = exportData as unknown as Record<string, unknown>[];
      if (options.format === 'xlsx') {
        exportToExcel(exportRows, selectedColumns, filename);
      } else {
        exportToCsv(exportRows, selectedColumns, filename);
      }

      showSnackbar(`成功导出 ${exportData.length} 条用户数据`, 'success');
    } catch (err: any) {
      if (err.message !== 'No data') {
        if (import.meta.env.DEV) {
          console.error('导出失败', err);
        }
        showSnackbar('导出失败，请稍后重试', 'error');
      }
      throw err;
    }
  };

  // 批量操作处理函数
  const handleBatchAction = (type: 'enable' | 'disable' | 'delete') => {
    const titles = {
      enable: '批量启用用户',
      disable: '批量禁用用户',
      delete: '批量删除用户',
    };
    const messages = {
      enable: `确定要启用选中的 ${selectedUserIds.size} 个用户吗？`,
      disable: `确定要禁用选中的 ${selectedUserIds.size} 个用户吗？`,
      delete: `删除后不可恢复，确定要删除选中的 ${selectedUserIds.size} 个用户吗？`,
    };
    setBatchAction({ type, title: titles[type], message: messages[type] });
    setBatchConfirmOpen(true);
  };

  const handleBatchConfirm = async () => {
    if (!batchAction || selectedUserIds.size === 0) return;
    const ids = [...selectedUserIds];
    setBatchLoading(true);
    try {
      if (batchAction.type === 'enable') {
        await batchUpdateUserStatus(ids, 'ACTIVE');
        showSnackbar(`成功启用 ${selectedUserIds.size} 个用户`, 'success');
      } else if (batchAction.type === 'disable') {
        await batchUpdateUserStatus(ids, 'INACTIVE');
        showSnackbar(`成功禁用 ${selectedUserIds.size} 个用户`, 'success');
      } else if (batchAction.type === 'delete') {
        await batchDeleteUsers(ids);
        showSnackbar(`成功删除 ${selectedUserIds.size} 个用户`, 'success');
      }
      setSelectedUserIds(new Set());
      loadUsers();
    } catch (err: any) {
      if (err.errorCode === 'PERMISSION_DENIED' || err.response?.status === 403) {
        showSnackbar('权限不足，只有超级管理员可以执行批量操作', 'error');
      } else if (err.errorCode === 'AUTH_FAILED' || err.response?.status === 401) {
        showSnackbar('登录已过期，请重新登录', 'error');
      } else {
        showSnackbar(err.userMessage || err.response?.data?.message || '批量操作失败', 'error');
      }
    } finally {
      setBatchLoading(false);
      setBatchConfirmOpen(false);
      setBatchAction(null);
    }
  };

  // 过滤可批量操作的用户（排除超级管理员）
  const selectableUsers = users.filter(u => u.role !== '1');
  const selectableIds = selectableUsers.map(u => u.id);
  const isAllSelected = selectableIds.length > 0 && selectableIds.every(id => selectedUserIds.has(id));
  const isIndeterminate = selectedUserIds.size > 0 && !isAllSelected;

  const handleSelectAll = () => {
    if (isAllSelected) {
      setSelectedUserIds(new Set());
    } else {
      setSelectedUserIds(new Set(selectableIds));
    }
  };

  const columns: GridColDef[] = [
    {
      field: 'id',
      headerName: 'ID',
      width: 70,
      renderCell: (params: GridRenderCellParams) => (
        <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.secondary' }}>
          {params.value}
        </Typography>
      ),
    },
    {
      field: 'fullName',
      headerName: '姓名',
      width: 160,
      renderCell: (params: GridRenderCellParams) => (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Avatar
            src={getAvatarUrl(params.row?.profilePicture)}
            sx={{ width: 28, height: 28, fontSize: 12, bgcolor: 'primary.main' }}
          >
            {params.value?.charAt(0) || '?'}
          </Avatar>
          <Typography variant="body2" sx={{ fontWeight: 500 }}>{params.value}</Typography>
        </Box>
      ),
    },
    {
      field: 'email',
      headerName: '邮箱',
      width: 230,
      renderCell: (params: GridRenderCellParams) => (
        <Typography variant="body2" color="text.secondary">{params.value}</Typography>
      ),
    },
    {
      field: 'role',
      headerName: '角色',
      width: 130,
      renderCell: (params: GridRenderCellParams) => {
        const role = ROLE_CHIP_MAP[params.value] || { label: params.value, color: 'default' as const };
        return <Chip label={role.label} size="small" color={role.color} variant="filled" />;
      },
    },
    {
      field: 'status',
      headerName: '状态',
      width: 100,
      renderCell: (params: GridRenderCellParams) => {
        const status = STATUS_MAP[params.value] || { label: params.value, color: 'default' as const };
        return (
          <Chip
            label={status.label}
            size="small"
            color={status.color}
            variant={params.value === 'ACTIVE' ? 'filled' : 'outlined'}
          />
        );
      },
    },
    {
      field: 'noteCount',
      headerName: '笔记数',
      width: 90,
      type: 'number',
      renderCell: (params: GridRenderCellParams) => (
        <Typography variant="body2" sx={{ fontWeight: 500 }}>{params.value ?? 0}</Typography>
      ),
    },
    {
      field: 'labelCount',
      headerName: '标签数',
      width: 90,
      type: 'number',
      renderCell: (params: GridRenderCellParams) => (
        <Typography variant="body2" sx={{ fontWeight: 500 }}>{params.value ?? 0}</Typography>
      ),
    },
    {
      field: 'createdAt',
      headerName: '注册时间',
      width: 180,
      renderCell: (params: GridRenderCellParams) => (
        <Typography variant="body2" color="text.secondary">
          {params.value ? new Date(params.value).toLocaleString() : '-'}
        </Typography>
      ),
    },
    {
      field: 'actions',
      headerName: '操作',
      width: 200,
      sortable: false,
      renderCell: (params: GridRenderCellParams) => {
        const row = params.row as UserRow;
        const isSuperAdmin = row.role === '1';
        return (
          <Stack direction="row" spacing={0.5}>
            <Tooltip title="查看详情">
              <IconButton
                size="small"
                aria-label="查看详情"
                onClick={() => navigate(`/admin/users/${row.id}`)}
                sx={{ '&:hover': { bgcolor: 'primary.50', color: 'primary.main' } }}
              >
                <Edit fontSize="small" />
              </IconButton>
            </Tooltip>
            {currentUser?.role === '1' && !isSuperAdmin && (
              <Tooltip title="修改角色">
                <IconButton
                  size="small"
                  aria-label="修改角色"
                  onClick={() => handleRoleChange(row.id, row.role)}
                  color="primary"
                  sx={{ '&:hover': { bgcolor: 'primary.50' } }}
                >
                  <AdminPanelSettings fontSize="small" />
                </IconButton>
              </Tooltip>
            )}
            {!isSuperAdmin && (
              <Tooltip title={row.status === 'ACTIVE' ? '禁用' : '启用'}>
                <IconButton
                  size="small"
                  aria-label={row.status === 'ACTIVE' ? '禁用用户' : '启用用户'}
                  onClick={() => handleStatusToggle(row.id, row.status)}
                  sx={{
                    '&:hover': {
                      bgcolor: row.status === 'ACTIVE' ? 'error.50' : 'success.50',
                    },
                  }}
                >
                  {row.status === 'ACTIVE' ? (
                    <Block fontSize="small" color="error" />
                  ) : (
                    <CheckCircle fontSize="small" color="success" />
                  )}
                </IconButton>
              </Tooltip>
            )}
            {row.status === 'PENDING' && !isSuperAdmin && (
              <>
                <Tooltip title="批准注册">
                  <IconButton
                    size="small"
                    aria-label="批准注册"
                    onClick={() => handleApprove(row.id)}
                    color="success"
                    sx={{ '&:hover': { bgcolor: 'success.50' } }}
                  >
                    <CheckCircle fontSize="small" />
                  </IconButton>
                </Tooltip>
                <Tooltip title="拒绝注册">
                  <IconButton
                    size="small"
                    aria-label="拒绝注册"
                    onClick={() => handleReject(row.id)}
                    color="error"
                    sx={{ '&:hover': { bgcolor: 'error.50' } }}
                  >
                    <Block fontSize="small" />
                  </IconButton>
                </Tooltip>
              </>
            )}
            {currentUser?.role === '1' && !isSuperAdmin && currentUser?.id !== row.id && (
              <Tooltip title="删除">
                <IconButton
                  size="small"
                  aria-label="删除用户"
                  onClick={() => handleDelete(row.id)}
                  sx={{ '&:hover': { bgcolor: 'error.50' } }}
                >
                  <Delete fontSize="small" color="error" />
                </IconButton>
              </Tooltip>
            )}
          </Stack>
        );
      },
    },
  ];

  return (
    <Box>
      {/* 页面标题 */}
      <Typography variant="h5" sx={{ fontWeight: 700, mb: 3 }}>用户管理</Typography>

      {/* 统计卡片 */}
      <Box sx={{ display: 'flex', gap: 2, mb: 3, flexWrap: 'wrap' }}>
        <Card sx={{ flex: '1 1 180px', minWidth: 180, bgcolor: 'primary.50', border: '1px solid', borderColor: 'primary.100' }}>
          <CardContent sx={{ py: 2, '&:last-child': { pb: 2 } }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <Avatar sx={{ bgcolor: 'primary.main', width: 40, height: 40 }}>
                <People fontSize="small" />
              </Avatar>
              <Box>
                <Typography variant="caption" color="text.secondary">总用户数</Typography>
                <Typography variant="h5" sx={{ fontWeight: 700, lineHeight: 1.2 }}>{total}</Typography>
              </Box>
            </Box>
          </CardContent>
        </Card>
        <Card sx={{ flex: '1 1 180px', minWidth: 180, bgcolor: 'success.50', border: '1px solid', borderColor: 'success.100' }}>
          <CardContent sx={{ py: 2, '&:last-child': { pb: 2 } }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <Avatar sx={{ bgcolor: 'success.main', width: 40, height: 40 }}>
                <CheckCircle fontSize="small" />
              </Avatar>
              <Box>
                <Typography variant="caption" color="text.secondary">活跃用户</Typography>
                <Typography variant="h5" sx={{ fontWeight: 700, lineHeight: 1.2 }}>{userStats.activeUsers}</Typography>
              </Box>
            </Box>
          </CardContent>
        </Card>
        <Card sx={{ flex: '1 1 180px', minWidth: 180, bgcolor: 'warning.50', border: '1px solid', borderColor: 'warning.100' }}>
          <CardContent sx={{ py: 2, '&:last-child': { pb: 2 } }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <Avatar sx={{ bgcolor: 'warning.main', width: 40, height: 40 }}>
                <AdminPanelSettings fontSize="small" />
              </Avatar>
              <Box>
                <Typography variant="caption" color="text.secondary">管理员</Typography>
                <Typography variant="h5" sx={{ fontWeight: 700, lineHeight: 1.2 }}>{userStats.adminUsers}</Typography>
              </Box>
            </Box>
          </CardContent>
        </Card>
        <Card sx={{ flex: '1 1 180px', minWidth: 180, bgcolor: 'grey.50', border: '1px solid', borderColor: 'grey.200' }}>
          <CardContent sx={{ py: 2, '&:last-child': { pb: 2 } }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <Avatar sx={{ bgcolor: 'grey.500', width: 40, height: 40 }}>
                <PersonOff fontSize="small" />
              </Avatar>
              <Box>
                <Typography variant="caption" color="text.secondary">已禁用</Typography>
                <Typography variant="h5" sx={{ fontWeight: 700, lineHeight: 1.2 }}>{userStats.inactiveUsers}</Typography>
              </Box>
            </Box>
          </CardContent>
        </Card>
      </Box>

      {/* 搜索/筛选栏 */}
      <Paper sx={{ p: 2, mb: 3, display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }} elevation={0} variant="outlined">
        <TextField
          size="small"
          placeholder="搜索姓名/邮箱..."
          value={keyword}
          onChange={(e) => {
            const value = e.target.value;
            // 限制搜索长度
            if (value.length <= 100) {
              setKeyword(value);
            }
          }}
          slotProps={{
            input: {
              startAdornment: (
                <InputAdornment position="start">
                  <Search sx={{ color: 'text.disabled', fontSize: 20 }} />
                </InputAdornment>
              ),
            },
            htmlInput: {
              maxLength: 100,
            },
          }}
          sx={{ minWidth: 260, '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
        />
        <TextField
          select
          size="small"
          label="状态"
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(0); }}
          sx={{ minWidth: 130, '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
        >
          <MenuItem value="">全部</MenuItem>
          <MenuItem value="ACTIVE">正常</MenuItem>
          <MenuItem value="INACTIVE">已禁用</MenuItem>
          <MenuItem value="PENDING">待审核</MenuItem>
          <MenuItem value="REJECTED">已拒绝</MenuItem>
        </TextField>
        <TextField
          select
          size="small"
          label="角色"
          value={roleFilter}
          onChange={(e) => { setRoleFilter(e.target.value); setPage(0); }}
          sx={{ minWidth: 130, '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
        >
          <MenuItem value="">全部</MenuItem>
          <MenuItem value="1">超级管理员</MenuItem>
          <MenuItem value="2">管理员</MenuItem>
          <MenuItem value="3">普通用户</MenuItem>
        </TextField>
        <Box sx={{ flex: 1 }} />
        <Button
          variant="outlined"
          startIcon={<FileDownload />}
          onClick={() => setExportDialogOpen(true)}
          sx={{
            borderRadius: 2,
            textTransform: 'none',
            fontWeight: 600,
            borderColor: 'grey.300',
            color: 'text.secondary',
            '&:hover': {
              borderColor: 'primary.main',
              color: 'primary.main',
              bgcolor: 'primary.50',
            },
          }}
        >
          导出数据
        </Button>
      </Paper>

      {/* 批量操作工具栏 */}
      {selectedUserIds.size > 0 && (
        <Paper
          elevation={0}
          sx={{
            p: 1.5,
            mb: 2,
            display: 'flex',
            alignItems: 'center',
            gap: 2,
            bgcolor: 'primary.50',
            border: '1px solid',
            borderColor: 'primary.200',
            borderRadius: 2,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flex: 1 }}>
            <Checkbox
              checked={isAllSelected}
              indeterminate={isIndeterminate}
              onChange={handleSelectAll}
              size="small"
            />
            <Typography variant="body2" sx={{ fontWeight: 600, color: 'primary.main' }}>
              已选 {selectedUserIds.size} 个用户
            </Typography>
          </Box>
          <Stack direction="row" spacing={1}>
            <Button
              size="small"
              variant="outlined"
              startIcon={<ToggleOn />}
              onClick={() => handleBatchAction('enable')}
              sx={{
                borderRadius: 2,
                textTransform: 'none',
                fontWeight: 600,
                borderColor: 'success.main',
                color: 'success.main',
                '&:hover': {
                  bgcolor: 'success.50',
                  borderColor: 'success.dark',
                },
              }}
            >
              批量启用
            </Button>
            <Button
              size="small"
              variant="outlined"
              startIcon={<ToggleOff />}
              onClick={() => handleBatchAction('disable')}
              sx={{
                borderRadius: 2,
                textTransform: 'none',
                fontWeight: 600,
                borderColor: 'warning.main',
                color: 'warning.main',
                '&:hover': {
                  bgcolor: 'warning.50',
                  borderColor: 'warning.dark',
                },
              }}
            >
              批量禁用
            </Button>
            <Button
              size="small"
              variant="outlined"
              startIcon={<DeleteSweep />}
              onClick={() => handleBatchAction('delete')}
              sx={{
                borderRadius: 2,
                textTransform: 'none',
                fontWeight: 600,
                borderColor: 'error.main',
                color: 'error.main',
                '&:hover': {
                  bgcolor: 'error.50',
                  borderColor: 'error.dark',
                },
              }}
            >
              批量删除
            </Button>
            <Divider orientation="vertical" flexItem />
            <Button
              size="small"
              onClick={() => setSelectedUserIds(new Set())}
              sx={{
                borderRadius: 2,
                textTransform: 'none',
                fontWeight: 600,
                color: 'text.secondary',
              }}
            >
              取消选择
            </Button>
          </Stack>
        </Paper>
      )}

      {/* 数据表格 */}
      <Paper elevation={0} variant="outlined" sx={{ overflow: 'hidden' }}>
        <DataGrid
          rows={users}
          columns={columns}
          loading={loading}
          rowCount={total}
          paginationMode="server"
          sortingMode="server"
          paginationModel={{ page, pageSize }}
          onPaginationModelChange={(model) => {
            setPage(model.page);
            setPageSize(model.pageSize);
          }}
          onSortModelChange={(model) => {
            if (model.length > 0) {
              setSortBy(model[0].field);
              setSortOrder(model[0].sort || 'desc');
            } else {
              setSortBy('createdAt');
              setSortOrder('desc');
            }
            setPage(0);
          }}
          pageSizeOptions={[10, 20, 50]}
          checkboxSelection
          rowSelectionModel={{ type: 'include' as const, ids: selectedUserIds } satisfies GridRowSelectionModel}
          onRowSelectionModelChange={(model: GridRowSelectionModel) => {
            const newSelection: Set<number> = 'ids' in model ? (model.ids as Set<number>) : new Set(model as number[]);
            // 过滤掉超级管理员，不允许选择
            const filtered = new Set([...newSelection].filter(id => {
              const user = users.find(u => u.id === id);
              return user && user.role !== '1';
            }));
            setSelectedUserIds(filtered);
          }}
          isRowSelectable={(params) => params.row.role !== '1'}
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
                {error ? (
                  <>
                    <People sx={{ fontSize: 64, color: 'error.main', mb: 1 }} />
                    <Typography variant="body1" color="error.main">加载失败</Typography>
                    <Typography variant="body2" color="text.disabled" sx={{ mb: 2 }}>{error}</Typography>
                    <Button variant="outlined" startIcon={<Refresh />} onClick={loadUsers} size="small" sx={{ borderRadius: 2 }}>重试</Button>
                  </>
                ) : (
                  <>
                    <People sx={{ fontSize: 64, color: 'grey.300', mb: 1 }} />
                    <Typography variant="body1" color="text.secondary">暂无用户数据</Typography>
                    <Typography variant="body2" color="text.disabled">尝试调整筛选条件</Typography>
                  </>
                )}
              </Box>
            ),
          }}
        />
      </Paper>

      {/* 确认对话框 */}
      <ConfirmDialog
        open={confirmOpen}
        title={confirmAction?.title || ''}
        message={confirmAction?.message || ''}
        confirmColor={confirmAction?.type === 'delete' ? 'error' : 'warning'}
        onConfirm={handleConfirm}
        onCancel={() => { setConfirmOpen(false); setConfirmAction(null); }}
        loading={confirmLoading}
        type={confirmAction?.type === 'delete' ? 'delete' : 'warning'}
      />

      {/* 角色修改对话框 */}
      <Dialog open={roleDialogOpen} onClose={() => setRoleDialogOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>修改用户角色</DialogTitle>
        <DialogContent>
          <TextField
            select
            fullWidth
            label="选择角色"
            value={selectedRole}
            onChange={(e) => setSelectedRole(e.target.value)}
            size="small"
            sx={{ mt: 1 }}
          >
            <MenuItem value="3">普通用户</MenuItem>
            <MenuItem value="2">管理员</MenuItem>
            <MenuItem value="1">超级管理员</MenuItem>
          </TextField>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setRoleDialogOpen(false)} sx={{ borderRadius: 2 }}>取消</Button>
          <Button onClick={handleRoleSubmit} variant="contained" color="primary" sx={{ borderRadius: 2 }}>确认修改</Button>
        </DialogActions>
      </Dialog>

      {/* 导出对话框 */}
      <ExportDialog
        open={exportDialogOpen}
        onClose={() => setExportDialogOpen(false)}
        onExport={handleExport}
        title="导出用户数据"
        fields={exportFields}
        totalCount={total}
        filteredCount={total}
        currentPageSize={users.length}
      />

      {/* 批量操作确认对话框 */}
      <ConfirmDialog
        open={batchConfirmOpen}
        title={batchAction?.title || ''}
        message={batchAction?.message || ''}
        confirmColor={batchAction?.type === 'delete' ? 'error' : 'warning'}
        onConfirm={handleBatchConfirm}
        onCancel={() => { setBatchConfirmOpen(false); setBatchAction(null); }}
        loading={batchLoading}
        type={batchAction?.type === 'delete' ? 'delete' : 'warning'}
      />

      {/* 拒绝注册对话框 */}
      <Dialog open={rejectDialogOpen} onClose={() => setRejectDialogOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>拒绝用户注册</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            请说明拒绝原因，该信息将记录在操作日志中
          </Typography>
          <TextField
            autoFocus
            margin="dense"
            label="拒绝原因"
            type="text"
            fullWidth
            variant="outlined"
            multiline
            rows={3}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="请输入拒绝原因..."
            sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setRejectDialogOpen(false)} sx={{ borderRadius: 2 }}>取消</Button>
          <Button
            onClick={handleRejectSubmit}
            variant="contained"
            color="error"
            disabled={!rejectReason.trim()}
            sx={{ borderRadius: 2 }}
          >
            确认拒绝
          </Button>
        </DialogActions>
      </Dialog>

    </Box>
  );
}
