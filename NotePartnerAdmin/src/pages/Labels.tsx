import { useEffect, useState, useCallback, useMemo } from 'react';
import {
  Typography, Paper, TextField, Box, IconButton, Tooltip,
  InputAdornment, Chip, MenuItem, Button, Tabs, Tab, Checkbox
} from '@mui/material';
import { DataGrid, type GridColDef, type GridRenderCellParams } from '@mui/x-data-grid';
import { 
  Delete, Search, Label, Star, Person, Add, Edit, Merge, BarChart,
  Refresh
} from '@mui/icons-material';
import { 
  getLabels, getPagedLabels, deleteLabel, createLabel, updateLabel, mergeLabels, batchDeleteLabels 
} from '../api/labelsApi';
import ConfirmDialog from '../components/ConfirmDialog';
import StatsCard from '../components/StatsCard';
import LabelFormDialog from '../components/LabelFormDialog';
import MergeLabelsDialog from '../components/MergeLabelsDialog';
import LabelStatistics from '../components/LabelStatistics';
import { useSnackbar } from '../hooks/useSnackbar';

interface LabelRow {
  id: number;
  name: string;
  isImportant?: boolean;
  userId?: number;
  userName?: string;
  noteCount?: number;
  createdAt?: string;
  updatedAt?: string;
  importance?: string;
}

export default function Labels() {
  const [labels, setLabels] = useState<LabelRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [keyword, setKeyword] = useState('');
  const [debouncedKeyword, setDebouncedKeyword] = useState('');
  const [importantFilter, setImportantFilter] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 删除相关状态
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<number>(0);
  const [confirmLoading, setConfirmLoading] = useState(false);

  // 标签表单相关状态
  const [formOpen, setFormOpen] = useState(false);
  const [formMode, setFormMode] = useState<'create' | 'edit'>('create');
  const [editingLabel, setEditingLabel] = useState<LabelRow | null>(null);
  const [formLoading, setFormLoading] = useState(false);

  // 合并相关状态
  const [mergeOpen, setMergeOpen] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [mergeLoading, setMergeLoading] = useState(false);

  // 排序相关状态
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  // 统计标签页
  const [activeTab, setActiveTab] = useState(0);

  // 批量删除相关状态
  const [batchDeleteOpen, setBatchDeleteOpen] = useState(false);
  const [batchDeleteLoading, setBatchDeleteLoading] = useState(false);

  // 所有标签（用于合并对话框）
  const [allLabels, setAllLabels] = useState<LabelRow[]>([]);

  const { show: showSnackbar } = useSnackbar();

  // 搜索防抖
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedKeyword(keyword);
      setPage(0);
    }, 300);
    return () => clearTimeout(timer);
  }, [keyword]);

  // 服务端分页加载标签
  const loadLabels = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getPagedLabels({
        page,
        size: pageSize,
        keyword: debouncedKeyword || undefined,
        isImportant: importantFilter === 'true' ? true : importantFilter === 'false' ? false : undefined,
        sortBy: sortBy || undefined,
        sortOrder: sortOrder || undefined,
      } as any);
      const data = res.data;
      setLabels(data.content || []);
      setTotal(data.totalElements || 0);
    } catch (err: any) {
      if (import.meta.env.DEV) {
        console.error('加载标签列表失败', err);
      }
      const errorMsg = err.response?.data?.message || '加载标签列表失败，请稍后重试';
      setError(errorMsg);
      showSnackbar(errorMsg, 'error');
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, debouncedKeyword, importantFilter, sortBy, sortOrder]);

  useEffect(() => {
    loadLabels();
  }, [loadLabels]);

  // 加载所有标签（用于合并对话框）
  const loadAllLabels = useCallback(async () => {
    try {
      const res = await getLabels();
      setAllLabels(Array.isArray(res.data) ? res.data : []);
    } catch {
      // 静默失败
    }
  }, []);

  useEffect(() => {
    loadAllLabels();
  }, [loadAllLabels]);

  // 删除标签
  const handleDelete = (labelId: number) => {
    setDeleteId(labelId);
    setConfirmOpen(true);
  };

  const handleConfirmDelete = async () => {
    setConfirmLoading(true);
    try {
      await deleteLabel(deleteId);
      showSnackbar('标签已删除', 'success');
      loadLabels();
      loadAllLabels();
    } catch (err: any) {
      showSnackbar(err.response?.data?.message || '删除失败', 'error');
    } finally {
      setConfirmLoading(false);
      setConfirmOpen(false);
    }
  };

  // 创建标签
  const handleCreate = () => {
    setFormMode('create');
    setEditingLabel(null);
    setFormOpen(true);
  };

  // 编辑标签
  const handleEdit = (label: LabelRow) => {
    setFormMode('edit');
    setEditingLabel(label);
    setFormOpen(true);
  };

  // 提交标签表单
  const handleFormSubmit = async (data: any) => {
    setFormLoading(true);
    try {
      if (formMode === 'create') {
        await createLabel(data);
        showSnackbar('标签创建成功', 'success');
      } else if (editingLabel) {
        await updateLabel(editingLabel.id, data);
        showSnackbar('标签更新成功', 'success');
      }
      setFormOpen(false);
      loadLabels();
      loadAllLabels();
    } catch (err: any) {
      showSnackbar(
        err.response?.data?.message || (formMode === 'create' ? '创建失败' : '更新失败'),
        'error'
      );
    } finally {
      setFormLoading(false);
    }
  };

  // 合并标签
  const handleMerge = () => {
    if (selectedIds.size < 2) {
      showSnackbar('请至少选择两个标签进行合并', 'error');
      return;
    }
    setMergeOpen(true);
  };

  const handleMergeSubmit = async (data: { labelIds: number[]; primaryLabelId: number }) => {
    setMergeLoading(true);
    try {
      await mergeLabels(data);
      showSnackbar('标签合并成功', 'success');
      setMergeOpen(false);
      setSelectedIds(new Set());
      loadLabels();
      loadAllLabels();
    } catch (err: any) {
      showSnackbar(
        err.response?.data?.message || '合并失败',
        'error'
      );
    } finally {
      setMergeLoading(false);
    }
  };

  // 批量删除
  const handleBatchDelete = async () => {
    if (selectedIds.size === 0) {
      showSnackbar('请至少选择一个标签', 'error');
      return;
    }
    setBatchDeleteOpen(true);
  };

  const handleConfirmBatchDelete = async () => {
    setBatchDeleteLoading(true);
    try {
      await batchDeleteLabels([...selectedIds]);
      showSnackbar(`成功删除 ${selectedIds.size} 个标签`, 'success');
      setBatchDeleteOpen(false);
      setSelectedIds(new Set());
      loadLabels();
      loadAllLabels();
    } catch (err: any) {
      showSnackbar(
        err.response?.data?.message || '批量删除失败',
        'error'
      );
    } finally {
      setBatchDeleteLoading(false);
    }
  };

  // 选择相关
  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(new Set(labels.map(l => l.id)));
    } else {
      setSelectedIds(new Set());
    }
  };

  const handleSelectRow = (id: number, checked: boolean) => {
    if (checked) {
      setSelectedIds(prev => new Set([...prev, id]));
    } else {
      setSelectedIds(prev => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  };

  const importantCount = useMemo(() => labels.filter(l => l.isImportant).length, [labels]);
  const totalNoteCount = useMemo(() => labels.reduce((sum, l) => sum + (l.noteCount || 0), 0), [labels]);

  const columns: GridColDef[] = useMemo(() => [
    {
      field: 'select',
      headerName: '',
      width: 50,
      sortable: false,
      disableColumnMenu: true,
      renderHeader: () => (
        <Checkbox
          checked={selectedIds.size > 0 && selectedIds.size === labels.length}
          indeterminate={selectedIds.size > 0 && selectedIds.size < labels.length}
          onChange={(e) => handleSelectAll(e.target.checked)}
          size="small"
        />
      ),
      renderCell: (params: GridRenderCellParams) => {
        const row = params.row as LabelRow;
        return (
          <Checkbox
            checked={selectedIds.has(row.id)}
            onChange={(e) => handleSelectRow(row.id, e.target.checked)}
            size="small"
          />
        );
      },
    },
    {
      field: 'id',
      headerName: 'ID',
      width: 70,
      renderCell: (params: GridRenderCellParams) => (
        <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.secondary' }}>{params.value}</Typography>
      ),
    },
    {
      field: 'name',
      headerName: '标签名',
      width: 220,
      renderCell: (params: GridRenderCellParams) => {
        const row = params.row as LabelRow;
        return (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Label sx={{ fontSize: 18, color: row.isImportant ? 'warning.main' : 'action.active' }} />
            <Typography variant="body2" sx={{ fontWeight: 500 }}>{params.value}</Typography>
            {row.isImportant && (
              <Star sx={{ fontSize: 14, color: 'warning.main' }} />
            )}
          </Box>
        );
      },
    },
    {
      field: 'isImportant',
      headerName: '重要',
      width: 90,
      renderCell: (params: GridRenderCellParams) => (
        <Chip
          label={params.value ? '重要' : '普通'}
          size="small"
          color={params.value ? 'warning' : 'default'}
          variant={params.value ? 'filled' : 'outlined'}
          icon={params.value ? <Star sx={{ fontSize: 14 }} /> : undefined}
        />
      ),
    },
    {
      field: 'userName',
      headerName: '所属用户',
      width: 150,
      renderCell: (params: GridRenderCellParams) => (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <Person sx={{ fontSize: 16, color: 'text.secondary' }} />
          <Typography variant="body2" sx={{ fontWeight: 500 }}>{params.value}</Typography>
        </Box>
      ),
    },
    {
      field: 'noteCount',
      headerName: '关联笔记数',
      width: 120,
      type: 'number',
      renderCell: (params: GridRenderCellParams) => (
        <Chip
          label={params.value ?? 0}
          size="small"
          variant="outlined"
          color={params.value > 0 ? 'primary' : 'default'}
        />
      ),
    },
    {
      field: 'createdAt',
      headerName: '创建时间',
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
      width: 120,
      sortable: false,
      renderCell: (params: GridRenderCellParams) => {
        const row = params.row as LabelRow;
        return (
          <Box sx={{ display: 'flex', gap: 0.5 }}>
            <Tooltip title="编辑">
              <IconButton
                size="small"
                onClick={() => handleEdit(row)}
                sx={{ '&:hover': { bgcolor: 'primary.50' } }}
              >
                <Edit fontSize="small" color="primary" />
              </IconButton>
            </Tooltip>
            <Tooltip title="删除">
              <IconButton
                size="small"
                onClick={() => handleDelete(row.id)}
                sx={{ '&:hover': { bgcolor: 'error.50' } }}
              >
                <Delete fontSize="small" color="error" />
              </IconButton>
            </Tooltip>
          </Box>
        );
      },
    },
  ], [selectedIds, labels]);

  return (
    <Box>
      {/* 页面标题 */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>标签管理</Typography>
        <Box sx={{ display: 'flex', gap: 1 }}>
          {selectedIds.size > 0 && (
            <>
              <Button
                variant="outlined"
                startIcon={<Merge />}
                onClick={handleMerge}
                disabled={selectedIds.size < 2}
                sx={{ borderRadius: 2, textTransform: 'none' }}
              >
                合并标签 ({selectedIds.size})
              </Button>
              <Button
                variant="outlined"
                color="error"
                startIcon={<Delete />}
                onClick={handleBatchDelete}
                sx={{ borderRadius: 2, textTransform: 'none' }}
              >
                批量删除 ({selectedIds.size})
              </Button>
            </>
          )}
          <Button
            variant="contained"
            startIcon={<Add />}
            onClick={handleCreate}
            sx={{ borderRadius: 2, textTransform: 'none' }}
          >
            创建标签
          </Button>
        </Box>
      </Box>

      {/* 标签页切换*/}
      <Paper sx={{ mb: 3, borderRadius: 2 }} elevation={0} variant="outlined">
        <Tabs
          value={activeTab}
          onChange={(_, newValue) => setActiveTab(newValue)}
          sx={{
            '& .MuiTab-root': {
              textTransform: 'none',
              fontWeight: 600,
              minHeight: 48,
            },
          }}
        >
          <Tab icon={<Label />} label="标签列表" iconPosition="start" />
          <Tab icon={<BarChart />} label="使用统计" iconPosition="start" />
        </Tabs>
      </Paper>

      {/* 标签列表标签页*/}
      {activeTab === 0 && (
        <>
          {/* 统计卡片 */}
          <Box sx={{ display: 'flex', gap: 2, mb: 3, flexWrap: 'wrap' }}>
            <Box sx={{ flex: '1 1 180px', minWidth: 180 }}>
              <StatsCard
                title="总标签数"
                value={total}
                icon={<Label />}
                color="#6366f1"
              />
            </Box>
            <Box sx={{ flex: '1 1 180px', minWidth: 180 }}>
              <StatsCard
                title="重要标签"
                value={importantCount}
                icon={<Star />}
                color="#f59e0b"
              />
            </Box>
            <Box sx={{ flex: '1 1 180px', minWidth: 180 }}>
              <StatsCard
                title="关联笔记总数"
                value={totalNoteCount}
                icon={<Label />}
                color="#10b981"
              />
            </Box>
          </Box>

          {/* 搜索/筛选栏 */}
          <Paper sx={{ p: 2, mb: 3, display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }} elevation={0} variant="outlined">
            <TextField
              size="small"
              placeholder="搜索标签名..."
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <Search sx={{ color: 'text.disabled', fontSize: 20 }} />
                    </InputAdornment>
                  ),
                },
              }}
              sx={{ minWidth: 260, '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
            />
            <TextField
              select
              size="small"
              label="重要性"
              value={importantFilter}
              onChange={(e) => { setImportantFilter(e.target.value); setPage(0); }}
              sx={{ minWidth: 130, '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
            >
              <MenuItem value="">全部</MenuItem>
              <MenuItem value="true">重要</MenuItem>
              <MenuItem value="false">普通</MenuItem>
            </TextField>
            <TextField
              select
              size="small"
              label="排序字段"
              value={sortBy}
              onChange={(e) => { setSortBy(e.target.value); setPage(0); }}
              sx={{ minWidth: 140, '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
            >
              <MenuItem value="createdAt">创建时间</MenuItem>
              <MenuItem value="updatedAt">更新时间</MenuItem>
              <MenuItem value="name">标签名</MenuItem>
              <MenuItem value="noteCount">笔记数</MenuItem>
            </TextField>
            <TextField
              select
              size="small"
              label="排序方向"
              value={sortOrder}
              onChange={(e) => { setSortOrder(e.target.value as 'asc' | 'desc'); setPage(0); }}
              sx={{ minWidth: 120, '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
            >
              <MenuItem value="desc">降序</MenuItem>
              <MenuItem value="asc">升序</MenuItem>
            </TextField>
            {(importantFilter || sortBy !== 'createdAt' || sortOrder !== 'desc') && (
              <Chip
                label="清除筛选"
                size="small"
                onDelete={() => { setImportantFilter(''); setSortBy('createdAt'); setSortOrder('desc'); setPage(0); }}
                variant="outlined"
              />
            )}
          </Paper>

          {/* 数据表格 */}
          <Paper elevation={0} variant="outlined" sx={{ overflow: 'hidden' }}>
            <DataGrid
              rows={labels}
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
                    {error ? (
                      <>
                        <Label sx={{ fontSize: 64, color: 'error.main', mb: 1 }} />
                        <Typography variant="body1" color="error.main">加载失败</Typography>
                        <Typography variant="body2" color="text.disabled" sx={{ mb: 2 }}>{error}</Typography>
                        <Button variant="outlined" startIcon={<Refresh />} onClick={loadLabels} size="small" sx={{ borderRadius: 2 }}>重试</Button>
                      </>
                    ) : (debouncedKeyword || importantFilter) ? (
                      <>
                        <Label sx={{ fontSize: 64, color: 'grey.300', mb: 1 }} />
                        <Typography variant="body1" color="text.secondary">没有匹配的标签</Typography>
                        <Typography variant="body2" color="text.disabled">尝试调整筛选条件</Typography>
                      </>
                    ) : (
                      <>
                        <Label sx={{ fontSize: 64, color: 'grey.300', mb: 1 }} />
                        <Typography variant="body1" color="text.secondary">暂无标签数据</Typography>
                        <Typography variant="body2" color="text.disabled">可以创建新标签来管理笔记</Typography>
                      </>
                    )}
                  </Box>
                ),
              }}
            />
          </Paper>
        </>
      )}

      {/* 使用统计标签页*/}
      {activeTab === 1 && (
        <LabelStatistics />
      )}

      {/* 确认删除对话框*/}
      <ConfirmDialog
        open={confirmOpen}
        title="确认删除标签"
        message="删除标签后将解除与所有笔记的关联，确定要删除吗？"
        confirmColor="error"
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmOpen(false)}
        loading={confirmLoading}
        type="delete"
      />

      {/* 批量删除确认对话框*/}
      <ConfirmDialog
        open={batchDeleteOpen}
        title="确认批量删除"
        message={`确定要删除选中的${selectedIds.size} 个标签吗？删除后将解除与所有笔记的关联。`}
        confirmColor="error"
        onConfirm={handleConfirmBatchDelete}
        onCancel={() => setBatchDeleteOpen(false)}
        loading={batchDeleteLoading}
        type="delete"
      />

      {/* 标签创建/编辑对话框*/}
      <LabelFormDialog
        open={formOpen}
        mode={formMode}
        initialData={editingLabel ? {
          id: editingLabel.id,
          name: editingLabel.name,
          isImportant: !!editingLabel.isImportant,
          importance: editingLabel.importance,
          userId: editingLabel.userId,
          userName: editingLabel.userName,
        } : undefined}
        onSubmit={handleFormSubmit}
        onCancel={() => setFormOpen(false)}
        loading={formLoading}
      />

      {/* 标签合并对话框*/}
      <MergeLabelsDialog
        open={mergeOpen}
        labels={allLabels.map(l => ({
          id: l.id,
          name: l.name,
          isImportant: !!l.isImportant,
          noteCount: l.noteCount ?? 0,
        }))}
        selectedIds={[...selectedIds]}
        onSubmit={handleMergeSubmit}
        onCancel={() => setMergeOpen(false)}
        loading={mergeLoading}
      />

    </Box>
  );
}
