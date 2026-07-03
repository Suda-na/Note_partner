import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Box, Typography, Paper, TextField, IconButton, Button,
  Dialog, DialogContent, DialogActions,
  Select, MenuItem, FormControl, InputLabel, Chip,
  Tooltip, Alert, Snackbar, Grid,
} from '@mui/material';
import { DataGrid, type GridColDef, type GridPaginationModel, type GridSortModel } from '@mui/x-data-grid';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Search as SearchIcon,
  Refresh as RefreshIcon,
  Preview as PreviewIcon,
  LibraryBooks,
  SystemUpdate,
} from '@mui/icons-material';
import {
  getTemplates, getTemplateStats, createTemplate, updateTemplate, deleteTemplate,
  type NoteTemplate, type TemplateStats, type TemplatePage,
  type CreateTemplateParams, type UpdateTemplateParams,
} from '../api/templatesApi';
import { ApiError } from '../api/adminApi';
import ConfirmDialog from '../components/ConfirmDialog';
import StatsCard from '../components/StatsCard';
import { useI18n } from '../contexts/I18nContext';
import { useAdminAuth } from '../hooks/useAdminAuth';

const PAGE_SIZE = 10;

export default function Templates() {
  const { t } = useI18n();
  const { isAdmin } = useAdminAuth();

  // Data state
  const [templates, setTemplates] = useState<NoteTemplate[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<TemplateStats>({ totalCount: 0, systemCount: 0, userCount: 0 });

  // Pagination & sorting
  const [page, setPage] = useState(0);
  const [sortModel, setSortModel] = useState<GridSortModel>([]);

  // Filters
  const [keyword, setKeyword] = useState('');
  const [debouncedKeyword, setDebouncedKeyword] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');

  // Search debounce
  useEffect(() => {
    const timer = setTimeout(() => setDebouncedKeyword(keyword), 300);
    return () => clearTimeout(timer);
  }, [keyword]);

  // Dialog state
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<NoteTemplate | null>(null);
  const [formName, setFormName] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formContent, setFormContent] = useState('');
  const [formCategory, setFormCategory] = useState('');
  const [formIcon, setFormIcon] = useState('');
  const [formIsSystem, setFormIsSystem] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Confirm dialog
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<NoteTemplate | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Preview dialog
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewTemplate, setPreviewTemplate] = useState<NoteTemplate | null>(null);

  // Toast
  const [toast, setToast] = useState<{ message: string; severity: 'success' | 'error' } | null>(null);

  // Load templates
  const loadTemplates = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {

      const data: TemplatePage = await getTemplates(page, PAGE_SIZE, debouncedKeyword || undefined, categoryFilter || undefined, true);
      setTemplates(data.content);
      setTotal(data.totalElements);
    } catch (err) {
      setError(err instanceof ApiError ? err.userMessage : '加载模板失败');
    } finally {
      setLoading(false);
    }
  }, [page, debouncedKeyword, categoryFilter, sortModel]);

  // Load stats
  const loadStats = useCallback(async () => {
    try {
      const data = await getTemplateStats();
      setStats(data);
    } catch {
      // silent
    }
  }, []);

  useEffect(() => {
    loadTemplates();
    loadStats();
  }, [loadTemplates, loadStats]);

  const handleRefresh = () => {
    loadTemplates();
    loadStats();
  };

  // Open create dialog
  const handleOpenCreate = () => {
    setEditingTemplate(null);
    setFormName('');
    setFormDescription('');
    setFormContent('');
    setFormCategory('');
    setFormIcon('');
    setFormIsSystem(true);
    setFormError(null);
    setDialogOpen(true);
  };

  // Open edit dialog
  const handleOpenEdit = (template: NoteTemplate) => {
    setEditingTemplate(template);
    setFormName(template.name);
    setFormDescription(template.description || '');
    setFormContent(template.content || '');
    setFormCategory(template.category || '');
    setFormIcon(template.icon || '');
    setFormIsSystem(template.isSystem);
    setFormError(null);
    setDialogOpen(true);
  };

  // Save (create or update)
  const handleSave = async () => {
    if (!formName.trim()) {
      setFormError(t.templates.nameRequired);
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      if (editingTemplate) {
        const params: UpdateTemplateParams = {
          name: formName.trim(),
          description: formDescription,
          content: formContent,
          category: formCategory,
          icon: formIcon,
          isSystem: formIsSystem,
        };
        await updateTemplate(editingTemplate.id, params);
        setToast({ message: t.templates.updateSuccess, severity: 'success' });
      } else {
        const params: CreateTemplateParams = {
          name: formName.trim(),
          description: formDescription,
          content: formContent,
          category: formCategory,
          icon: formIcon,
          isSystem: formIsSystem,
        };
        await createTemplate(params);
        setToast({ message: t.templates.createSuccess, severity: 'success' });
      }
      setDialogOpen(false);
      handleRefresh();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.userMessage : '操作失败');
    } finally {
      setSaving(false);
    }
  };

  // Delete
  const handleDeleteClick = (template: NoteTemplate) => {
    setDeleteTarget(template);
    setConfirmOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteTemplate(deleteTarget.id);
      setToast({ message: t.templates.deleteSuccess, severity: 'success' });
      setConfirmOpen(false);
      setDeleteTarget(null);
      handleRefresh();
    } catch (err) {
      setToast({ message: err instanceof ApiError ? err.userMessage : '删除失败', severity: 'error' });
    } finally {
      setDeleting(false);
    }
  };

  // Columns
  const columns: GridColDef[] = useMemo(() => [
    {
      field: 'name',
      headerName: t.templates.templateName,
      flex: 1.5,
      minWidth: 150,
      renderCell: (params) => (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Typography variant="body2" sx={{ fontSize: '1.2rem' }}>
            {params.row.icon || '📝'}
          </Typography>
          <Typography variant="body2" sx={{ fontWeight: 500 }}>
            {params.row.name}
          </Typography>
        </Box>
      ),
    },
    {
      field: 'description',
      headerName: t.templates.description,
      flex: 2,
      minWidth: 200,
      renderCell: (params) => (
        <Typography variant="body2" color="text.secondary" noWrap>
          {params.row.description || '-'}
        </Typography>
      ),
    },
    {
      field: 'category',
      headerName: t.templates.category,
      width: 100,
      renderCell: (params) => (
        <Chip
          label={params.row.category || t.templates.categories['其他']}
          size="small"
          variant="outlined"
        />
      ),
    },

    {
      field: 'usageCount',
      headerName: t.templates.usageCount,
      width: 100,
      type: 'number',
      align: 'center',
      headerAlign: 'center',
    },
    {
      field: 'updatedAt',
      headerName: t.templates.updatedAt,
      width: 170,
      valueFormatter: (value: string) => {
        if (!value) return '-';
        return new Date(value).toLocaleString();
      },
    },
    {
      field: 'actions',
      headerName: t.templates.actions,
      width: 140,
      sortable: false,
      renderCell: (params) => (
        <Box sx={{ display: 'flex', gap: 0.5 }}>
          <Tooltip title={t.templates.preview}>
            <IconButton size="small" onClick={() => { setPreviewTemplate(params.row); setPreviewOpen(true); }}>
              <PreviewIcon fontSize="small" />
            </IconButton>
          </Tooltip>
          {isAdmin && (
            <Tooltip title={t.common.edit}>
              <IconButton size="small" onClick={() => handleOpenEdit(params.row)}>
                <EditIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
          {isAdmin && (
            <Tooltip title={t.common.delete}>
              <IconButton size="small" color="error" onClick={() => handleDeleteClick(params.row)}>
                <DeleteIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
        </Box>
      ),
    },
  ], [t]);

  // Category options
  const categoryOptions = useMemo(() => [
    { value: '', label: t.templates.allCategories },
    { value: '工作', label: t.templates.categories['工作'] },
    { value: '学习', label: t.templates.categories['学习'] },
    { value: '生活', label: t.templates.categories['生活'] },
    { value: '其他', label: t.templates.categories['其他'] },
  ], [t]);

  return (
    <Box>
      {/* Page Title */}
      <Typography variant="h5" sx={{ fontWeight: 700, mb: 1 }}>
        {t.templates.title}
      </Typography>
      <Typography variant="body2" sx={{ color: 'text.secondary', mb: 3 }}>
        {t.templates.systemTemplateManagementTip}
      </Typography>

      {/* Stats Cards */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid size={{ xs: 6 }}>
          <StatsCard
            title={t.templates.totalTemplates}
            value={stats.totalCount}
            icon={<LibraryBooks />}
            color="#6366f1"
            gradient="linear-gradient(135deg, #6366f1 0%, #818cf8 100%)"
          />
        </Grid>
        <Grid size={{ xs: 6 }}>
          <StatsCard
            title={t.templates.systemTemplates}
            value={stats.systemCount}
            icon={<SystemUpdate />}
            color="#f59e0b"
            gradient="linear-gradient(135deg, #f59e0b 0%, #fbbf24 100%)"
          />
        </Grid>
      </Grid>

      {/* Toolbar */}
      <Paper sx={{ p: 2, mb: 3, display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }} elevation={0} variant="outlined">
        <TextField
          size="small"
          placeholder={t.templates.searchPlaceholder}
          value={keyword}
          onChange={(e) => { setKeyword(e.target.value); setPage(0); }}
          slotProps={{
            input: {
              startAdornment: <SearchIcon fontSize="small" sx={{ mr: 1, color: 'text.secondary' }} />,
            },
          }}
          sx={{ minWidth: 280, flex: 1, '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
        />
        <FormControl size="small" sx={{ minWidth: 140, borderRadius: 2 }}>
          <InputLabel>{t.templates.categoryFilter}</InputLabel>
          <Select
            value={categoryFilter}
            label={t.templates.categoryFilter}
            onChange={(e) => { setCategoryFilter(e.target.value); setPage(0); }}
          >
            {categoryOptions.map((opt) => (
              <MenuItem key={opt.value} value={opt.value}>{opt.label}</MenuItem>
            ))}
          </Select>
        </FormControl>
        <Box sx={{ flex: 1 }} />
        <Tooltip title={t.common.refresh}>
          <IconButton onClick={handleRefresh}><RefreshIcon /></IconButton>
        </Tooltip>
        {isAdmin && (
          <Button variant="contained" startIcon={<AddIcon />} onClick={handleOpenCreate}>
            {t.templates.addTemplate}
          </Button>
        )}
      </Paper>

      {/* DataGrid */}
      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>
      )}
      <Paper sx={{ height: 520, width: '100%', borderRadius: 2 }} elevation={0} variant="outlined">
        <DataGrid
          rows={templates}
          columns={columns}
          rowCount={total}
          loading={loading}
          pageSizeOptions={[PAGE_SIZE]}
          paginationModel={{ page, pageSize: PAGE_SIZE }}
          onPaginationModelChange={(model: GridPaginationModel) => setPage(model.page)}
          paginationMode="server"
          sortingMode="server"
          sortModel={sortModel}
          onSortModelChange={setSortModel}
          disableRowSelectionOnClick
          sx={{
            border: 'none',
            '& .MuiDataGrid-cell': { alignItems: 'center' },
          }}
          localeText={{ noRowsLabel: t.common.noData }}
        />
      </Paper>

      {/* Create/Edit Dialog */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth slotProps={{ paper: { sx: { borderRadius: 3, overflow: 'hidden' } } }}>
        {/* Header */}
        <Box sx={{ px: 3, pt: 3, pb: 2, background: 'linear-gradient(135deg, #6366f1 0%, #818cf8 100%)', color: '#fff' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Box sx={{ width: 40, height: 40, borderRadius: 2, background: 'rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.4rem' }}>
              {formIcon || '📝'}
            </Box>
            <Box>
              <Typography variant="h6" sx={{ fontWeight: 700 }}>
                {editingTemplate ? t.templates.editTemplate : t.templates.addTemplate}
              </Typography>
              <Typography variant="caption" sx={{ opacity: 0.85 }}>
                {t.templates.systemTemplateTip}
              </Typography>
            </Box>
          </Box>
        </Box>

        <DialogContent sx={{ px: 3, pt: 3, pb: 1 }}>
          {formError && (
            <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>{formError}</Alert>
          )}

          {/* Section: 基本信息 */}
          <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 1, mb: 1.5, display: 'block' }}>
            基本信息
          </Typography>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, mb: 3 }}>
            <TextField
              label={t.templates.templateName}
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              required
              fullWidth
              size="small"
              placeholder="为模板起一个清晰的名字"
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
            />
            <TextField
              label={t.templates.description}
              value={formDescription}
              onChange={(e) => setFormDescription(e.target.value)}
              fullWidth
              size="small"
              multiline
              rows={2}
              placeholder="简要描述模板的用途和适用场景"
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
            />
            <Box sx={{ display: 'flex', gap: 2 }}>
              <FormControl size="small" sx={{ minWidth: 200 }}>
                <InputLabel>{t.templates.category}</InputLabel>
                <Select
                  value={formCategory}
                  label={t.templates.category}
                  onChange={(e) => setFormCategory(e.target.value)}
                  sx={{ borderRadius: 2 }}
                >
                  {categoryOptions.filter(o => o.value !== '').map((opt) => (
                    <MenuItem key={opt.value} value={opt.value}>{opt.label}</MenuItem>
                  ))}
                </Select>
              </FormControl>
              <TextField
                label={t.templates.icon}
                value={formIcon}
                onChange={(e) => setFormIcon(e.target.value)}
                size="small"
                placeholder="如 📋"
                sx={{ minWidth: 140, '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
              />
            </Box>
          </Box>

          {/* Section: 模板内容 */}
          <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 1, mb: 1.5, display: 'block' }}>
            模板内容
          </Typography>
          <TextField
            value={formContent}
            onChange={(e) => setFormContent(e.target.value)}
            fullWidth
            multiline
            rows={10}
            size="small"
            placeholder="# 标题&#10;&#10;在此编写模板内容，支持 Markdown 格式..."
            sx={{
              mb: 2,
              '& .MuiOutlinedInput-root': {
                borderRadius: 2,
                fontFamily: 'monospace',
                fontSize: '0.9rem',
                lineHeight: 1.7,
              },
            }}
          />
        </DialogContent>

        <DialogActions sx={{ px: 3, pb: 2.5, pt: 1.5 }}>
          <Button
            onClick={() => setDialogOpen(false)}
            sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 600 }}
          >
            {t.common.cancel}
          </Button>
          <Button
            variant="contained"
            onClick={handleSave}
            disabled={saving}
            sx={{
              borderRadius: 2,
              textTransform: 'none',
              fontWeight: 600,
              px: 4,
              background: 'linear-gradient(135deg, #6366f1 0%, #818cf8 100%)',
              boxShadow: '0 4px 14px rgba(99, 102, 241, 0.4)',
              '&:hover': {
                background: 'linear-gradient(135deg, #4f46e5 0%, #6366f1 100%)',
                boxShadow: '0 6px 20px rgba(99, 102, 241, 0.5)',
              },
            }}
          >
            {saving ? t.common.loading : t.common.save}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Preview Dialog */}
      <Dialog open={previewOpen} onClose={() => setPreviewOpen(false)} maxWidth="sm" fullWidth slotProps={{ paper: { sx: { borderRadius: 3, overflow: 'hidden' } } }}>
        {/* Header */}
        <Box sx={{ px: 3, pt: 3, pb: 2, background: 'linear-gradient(135deg, #f59e0b 0%, #fbbf24 100%)', color: '#fff' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Box sx={{ width: 40, height: 40, borderRadius: 2, background: 'rgba(255,255,255,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.4rem' }}>
              {previewTemplate?.icon || '👁️'}
            </Box>
            <Box>
              <Typography variant="h6" sx={{ fontWeight: 700 }}>
                {previewTemplate?.name}
              </Typography>
              <Box sx={{ display: 'flex', gap: 1, mt: 0.5 }}>
                <Chip label={previewTemplate?.category || t.templates.categories['其他']} size="small" sx={{ bgcolor: 'rgba(255,255,255,0.25)', color: '#fff', fontWeight: 600, height: 22, '& .MuiChip-label': { fontSize: 11 } }} />
                <Chip label={`${previewTemplate?.usageCount ?? 0} 次使用`} size="small" sx={{ bgcolor: 'rgba(255,255,255,0.25)', color: '#fff', fontWeight: 600, height: 22, '& .MuiChip-label': { fontSize: 11 } }} />
              </Box>
            </Box>
          </Box>
        </Box>

        <DialogContent sx={{ px: 3, pt: 3, pb: 2 }}>
          {previewTemplate ? (
            <Box>
              {previewTemplate.description && (
                <Typography variant="body2" sx={{ color: 'text.secondary', mb: 2, lineHeight: 1.6 }}>
                  {previewTemplate.description}
                </Typography>
              )}
              <Paper variant="outlined" sx={{ p: 2.5, backgroundColor: 'grey.50', borderRadius: 2, maxHeight: 400, overflow: 'auto', border: '1px solid', borderColor: 'divider' }}>
                <Typography
                  variant="body2"
                  sx={{
                    whiteSpace: 'pre-wrap',
                    fontFamily: 'monospace',
                    fontSize: '0.85rem',
                    lineHeight: 1.7,
                    margin: 0,
                    color: 'text.primary',
                  }}
                >
                  {previewTemplate.content || t.templates.noPreview}
                </Typography>
              </Paper>
            </Box>
          ) : (
            <Typography color="text.secondary">{t.templates.noPreview}</Typography>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button
            onClick={() => setPreviewOpen(false)}
            variant="contained"
            sx={{
              borderRadius: 2,
              textTransform: 'none',
              fontWeight: 600,
              background: 'linear-gradient(135deg, #f59e0b 0%, #fbbf24 100%)',
              boxShadow: '0 4px 14px rgba(245, 158, 11, 0.4)',
            }}
          >
            {t.common.close}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Confirm Delete Dialog */}
      <ConfirmDialog
        open={confirmOpen}
        title={t.templates.deleteTemplate}
        message={t.templates.confirmDelete}
        confirmText={t.common.delete}
        confirmColor="error"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => { setConfirmOpen(false); setDeleteTarget(null); }}
      />

      {/* Toast */}
      <Snackbar
        open={!!toast}
        autoHideDuration={3000}
        onClose={() => setToast(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        {toast ? (
          <Alert severity={toast.severity} onClose={() => setToast(null)} variant="filled">
            {toast.message}
          </Alert>
        ) : undefined}
      </Snackbar>
    </Box>
  );
}
