import { useEffect, useState, useCallback, useMemo, type CSSProperties } from 'react';
import {
  Typography, Paper, TextField, Box, IconButton, Tooltip,
  InputAdornment, Card, CardContent, Stack, Dialog, DialogTitle, DialogContent,
  DialogActions, Button, Tabs, Tab, Chip, Divider, ToggleButtonGroup, ToggleButton,
  MenuItem, FormControl, InputLabel, Select,
  ImageList, ImageListItem, Checkbox, List, ListItem, ListItemButton, ListItemIcon, ListItemText,
} from '@mui/material';
import { DataGrid, type GridColDef, type GridRowSelectionModel } from '@mui/x-data-grid';
import {
  Delete, Search, Visibility, Description, Group, Label, DeleteSweep,
  RestoreFromTrash, Archive, Unarchive, DeleteForever,
  Code, Fullscreen, FullscreenExit, Print, Download,
  Clear as ClearIcon, Refresh,
} from '@mui/icons-material';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneLight } from 'react-syntax-highlighter/dist/esm/styles/prism';
import {
  getTrashedNotes, trashNote, restoreNote, batchRestoreNotes, batchTrashNotes, permanentDeleteNote, batchPermanentDeleteNotes, emptyTrash,
  getArchivedNotes, archiveNote, unarchiveNote, batchUnarchiveNotes, getNoteDetail,
  getAllNotes,
} from '../api/notesApi';
import { getUsers } from '../api/usersApi';
import { getLabels } from '../api/labelsApi';
import ExportDialog, { type ExportOptions, type ExportField } from '../components/ExportDialog';
import ConfirmDialog from '../components/ConfirmDialog';
import { useSnackbar } from '../hooks/useSnackbar';

/* ==================== 类型定义 ==================== */
interface NoteRow {
  id: number;
  title: string;
  content?: string;
  contentPreview: string;
  createdBy: string;
  createdById: number;
  createdAt: string;
  updatedAt: string;
  collaboratorCount: number;
  labelCount: number;
  labelNames?: string[];
  collaborators?: { id: number; name: string }[];
  isTrashed: boolean;
  trashedAt?: string;
  isArchived: boolean;
  archivedAt?: string;
  folderId?: number;
  folderName?: string;
  folderPath?: string;
}
type TabType = 'active' | 'trash' | 'archived';

/* ==================== 工具函数 ==================== */
const escapeHtml = (str: string) => str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/* ==================== Markdown 预览组件 ==================== */
const MarkdownPreview = ({ content }: { content: string }) => (
  <Box sx={{
    '& h1': { fontSize: '1.8rem', fontWeight: 700, mt: 3, mb: 1.5, pb: 0.5, borderBottom: '1px solid', borderColor: 'grey.200' },
    '& h2': { fontSize: '1.5rem', fontWeight: 700, mt: 2.5, mb: 1.5, pb: 0.5, borderBottom: '1px solid', borderColor: 'grey.100' },
    '& h3': { fontSize: '1.25rem', fontWeight: 600, mt: 2, mb: 1 },
    '& p': { mb: 1, lineHeight: 1.8 },
    '& ul, & ol': { pl: 3, mb: 1 },
    '& li': { mb: 0.5, lineHeight: 1.7 },
    '& blockquote': { borderLeft: 4, borderColor: 'primary.main', pl: 2, ml: 0, my: 1.5, color: 'text.secondary', bgcolor: 'grey.50', py: 1, borderRadius: 1 },
    '& code': { bgcolor: 'grey.100', px: 0.8, py: 0.3, borderRadius: 0.5, fontSize: '0.875em', fontFamily: '"Fira Code","Consolas",monospace' },
    '& pre': { bgcolor: '#fafafa', p: 2, borderRadius: 1, overflow: 'auto', my: 1.5, border: '1px solid', borderColor: 'grey.200' },
    '& pre code': { bgcolor: 'transparent', p: 0 },
    '& table': { borderCollapse: 'collapse', width: '100%', my: 2 },
    '& th, & td': { border: '1px solid', borderColor: 'grey.300', px: 1.5, py: 1, textAlign: 'left' },
    '& th': { bgcolor: 'grey.50', fontWeight: 600 },
    '& hr': { border: 'none', borderTop: '1px solid', borderColor: 'grey.200', my: 2 },
    '& img': { maxWidth: '100%', borderRadius: 1 },
    '& a': { color: 'primary.main', textDecoration: 'none', '&:hover': { textDecoration: 'underline' } },
  }}>
    <ReactMarkdown remarkPlugins={[remarkGfm]} disallowedElements={['script', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'style', 'link', 'meta']} components={{
      code({ className, children, ...props }) {
        const m = /language-(\w+)/.exec(className || '');
        const s = String(children).replace(/\n$/, '');
        if (m) return <SyntaxHighlighter style={oneLight as Record<string, CSSProperties>} language={m[1]} PreTag="div">{s}</SyntaxHighlighter>;
        return <code className={className} {...props}>{children}</code>;
      },
    }}>{content}</ReactMarkdown>
  </Box>
);

/* ==================== 主组件 ==================== */
export default function Notes() {
  const [activeTab, setActiveTab] = useState<TabType>('active');
  const [notes, setNotes] = useState<NoteRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [keyword, setKeyword] = useState('');
  const [debouncedKeyword, setDebouncedKeyword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());

  /* 筛选与排序 */
  const [createdBy, setCreatedBy] = useState<number | ''>('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [userOptions, setUserOptions] = useState<Array<{ id: number; fullName: string; email: string }>>([]);
  const [labelFilter, setLabelFilter] = useState<number | ''>('');
  const [labelOptions, setLabelOptions] = useState<Array<{ id: number; name: string }>>([]);
  const [folderFilter, setFolderFilter] = useState<number | ''>('');
  const [folderOptions, setFolderOptions] = useState<Array<{ id: number; name: string; path?: string }>>([]);

  /* 对话框 */
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<{ title: string; message: string; onConfirm: () => Promise<void>; color: 'error' | 'warning' | 'primary'; type: 'delete' | 'warning' } | null>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [batchConfirmOpen, setBatchConfirmOpen] = useState(false);
  const [batchAction, setBatchAction] = useState<{ title: string; message: string; onConfirm: () => Promise<void> } | null>(null);
  const [batchLoading, setBatchLoading] = useState(false);
  const [trashBatchChoiceOpen, setTrashBatchChoiceOpen] = useState(false);
  const { show: showSnackbar } = useSnackbar();

  /* 详情 */
  const [detailDialog, setDetailDialog] = useState<{ open: boolean; note: NoteRow | null }>({ open: false, note: null });
  const [detailContent, setDetailContent] = useState('');
  const [detailImages, setDetailImages] = useState<string[]>([]);
  const [detailListItems, setDetailListItems] = useState<{ id: number; content: string; isDone: boolean; orderIndex: number }[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [previewMode, setPreviewMode] = useState<'preview' | 'source'>('preview');
  const [fullscreen, setFullscreen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);

  /* ==================== 数据加载 ==================== */
  // 加载用户列表供筛选下拉使用
  // 注意：size=9999 为临时方案，当用户总数超过此值会丢失数据
  useEffect(() => {
    getUsers({ page: 0, size: 9999 }).then(res => {
      const raw = res.data.content || res.data || [];
      const users: Array<{ id: number; fullName: string; email: string }> = raw.map((u: any) => ({
        id: Number(u.id), fullName: String(u.fullName ?? ''), email: String(u.email ?? ''),
      }));
      setUserOptions(users);
    }).catch(() => {});
  }, []);

  // 加载标签列表供筛选下拉使用
  useEffect(() => {
    getLabels().then(res => {
      const raw = res.data || [];
      const labels: Array<{ id: number; name: string }> = raw.map((l: any) => ({
        id: Number(l.id), name: String(l.name ?? ''),
      }));
      setLabelOptions(labels);
    }).catch(() => {});
  }, []);

  const loadNotes = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {
        page, size: pageSize,
        keyword: debouncedKeyword || undefined,
        createdBy: createdBy || undefined,
        sortBy: sortBy || undefined,
        sortOrder: sortOrder || undefined,
        labelId: labelFilter || undefined,
        folderId: folderFilter || undefined,
      };
      const apiMap = { active: getAllNotes, trash: getTrashedNotes, archived: getArchivedNotes };
      const res = await apiMap[activeTab](params);
      const rows = (res.data.content || []) as NoteRow[];
      setNotes(rows);
      setTotal(res.data.totalElements || 0);
      // 从当前页笔记中提取目录选项（去重），作为首次实现的简单方案
      const folderMap = new Map<number, { id: number; name: string; path?: string }>();
      rows.forEach((n) => {
        if (n.folderId != null && !folderMap.has(n.folderId)) {
          folderMap.set(n.folderId, { id: n.folderId, name: n.folderName || `目录 ${n.folderId}`, path: n.folderPath });
        }
      });
      setFolderOptions(Array.from(folderMap.values()).sort((a, b) => a.name.localeCompare(b.name, 'zh-CN')));
    } catch (err) {
      if (import.meta.env.DEV) {
        console.error('加载笔记列表失败', err);
      }
      setError('加载笔记列表失败，请稍后重试');
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, debouncedKeyword, activeTab, createdBy, sortBy, sortOrder, labelFilter, folderFilter]);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedKeyword(keyword);
      setPage(0);
    }, 300);
    return () => clearTimeout(t);
  }, [keyword]);

  useEffect(() => { loadNotes(); }, [loadNotes]);

  useEffect(() => {
    setPage(0);
    setKeyword('');
    setDebouncedKeyword('');
    setSelectedIds(new Set());
    setCreatedBy('');
    setLabelFilter('');
    setFolderFilter('');
    setSortBy(activeTab === 'trash' ? 'trashedAt' : activeTab === 'archived' ? 'archivedAt' : 'createdAt');
    setSortOrder('desc');
  }, [activeTab]);

  /* ==================== 操作方法 ==================== */
  const showConfirm = (a: typeof confirmAction) => {
    setConfirmAction(a);
    setConfirmOpen(true);
  };

  const doConfirm = async () => {
    if (!confirmAction) return;
    setConfirmLoading(true);
    try {
      await confirmAction.onConfirm();
    } catch (e: any) {
      showSnackbar(e.response?.data?.message || '操作失败', 'error');
    } finally {
      setConfirmLoading(false);
      setConfirmOpen(false);
    }
  };

  const doBatchConfirm = async () => {
    if (!batchAction) return;
    setBatchLoading(true);
    try {
      await batchAction.onConfirm();
    } catch (e: any) {
      showSnackbar(e.response?.data?.message || '操作失败', 'error');
    } finally {
      setBatchLoading(false);
      setBatchConfirmOpen(false);
    }
  };

  const handleTrash = (id: number) => showConfirm({
    title: '移入回收站',
    message: '确定将此笔记移入回收站？可在回收站中恢复。',
    color: 'warning',
    type: 'warning',
    onConfirm: async () => {
      await trashNote(id);
      showSnackbar('已移入回收站', 'success');
      loadNotes();
    },
  });

  const handleRestore = (id: number) => showConfirm({
    title: '恢复笔记',
    message: '确定恢复此笔记？将回到笔记列表。',
    color: 'primary',
    type: 'warning',
    onConfirm: async () => {
      await restoreNote(id);
      showSnackbar('已恢复', 'success');
      loadNotes();
    },
  });

  const handlePermanentDelete = (id: number) => showConfirm({
    title: '永久删除',
    message: '此操作不可恢复！确定永久删除？',
    color: 'error',
    type: 'delete',
    onConfirm: async () => {
      await permanentDeleteNote(id);
      showSnackbar('已永久删除', 'success');
      loadNotes();
    },
  });

  const handleArchive = (id: number) => showConfirm({
    title: '归档笔记',
    message: '归档后变为只读，不可编辑。确定归档？',
    color: 'primary',
    type: 'warning',
    onConfirm: async () => {
      await archiveNote(id);
      showSnackbar('已归档', 'success');
      loadNotes();
    },
  });

  const handleUnarchive = (id: number) => showConfirm({
    title: '取消归档',
    message: '确定取消归档？将恢复到笔记列表。',
    color: 'primary',
    type: 'warning',
    onConfirm: async () => {
      await unarchiveNote(id);
      showSnackbar('已取消归档', 'success');
      loadNotes();
    },
  });

  const handleEmptyTrash = () => showConfirm({
    title: '清空回收站',
    message: '将永久删除回收站所有笔记，不可恢复！',
    color: 'error',
    type: 'delete',
    onConfirm: async () => {
      await emptyTrash();
      showSnackbar('回收站已清空', 'success');
      loadNotes();
    },
  });

  const handleBatchAction = () => {
    if (selectedIds.size === 0) {
      showSnackbar('请先选择笔记', 'warning');
      return;
    }
    const ids = [...selectedIds];

    // "全部笔记"Tab：按笔记状态分类处理
    if (activeTab === 'active') {
      // 获取选中笔记的状态
      const selectedNotes = notes.filter(n => selectedIds.has(n.id));
      const activeIds = selectedNotes.filter(n => !n.isTrashed && !n.isArchived).map(n => n.id);
      const trashedIds = selectedNotes.filter(n => n.isTrashed).map(n => n.id);
      const archivedIds = selectedNotes.filter(n => n.isArchived).map(n => n.id);

      // 如果选中的都是同一类型，直接执行对应操作
      if (activeIds.length > 0 && trashedIds.length === 0 && archivedIds.length === 0) {
        setBatchAction({
          title: '批量移入回收站',
          message: `确定将 ${activeIds.length} 条笔记移入回收站？`,
          onConfirm: async () => {
            await batchTrashNotes(activeIds);
            showSnackbar(`已移入 ${activeIds.length} 条`, 'success');
            setSelectedIds(new Set());
            loadNotes();
          },
        });
      } else if (trashedIds.length > 0 && activeIds.length === 0 && archivedIds.length === 0) {
        setBatchAction({
          title: '批量永久删除',
          message: `确定永久删除 ${trashedIds.length} 条笔记？不可恢复！`,
          onConfirm: async () => {
            await batchPermanentDeleteNotes(trashedIds);
            showSnackbar(`已删除 ${trashedIds.length} 条`, 'success');
            setSelectedIds(new Set());
            loadNotes();
          },
        });
      } else if (archivedIds.length > 0 && activeIds.length === 0 && trashedIds.length === 0) {
        setBatchAction({
          title: '批量取消归档',
          message: `确定取消归档 ${archivedIds.length} 条笔记？`,
          onConfirm: async () => {
            await batchUnarchiveNotes(archivedIds);
            showSnackbar(`已取消归档 ${archivedIds.length} 条`, 'success');
            setSelectedIds(new Set());
            loadNotes();
          },
        });
      } else {
        // 混合状态：提示用户
        showSnackbar('请选择同一状态的笔记进行批量操作', 'warning');
        return;
      }
    } else if (activeTab === 'trash') {
      // 回收站Tab：显示选择对话框让用户选择恢复或永久删除
      setTrashBatchChoiceOpen(true);
      return; // 不立即打开确认对话框
    } else if (activeTab === 'archived') {
      setBatchAction({
        title: '批量取消归档',
        message: `确定取消归档 ${ids.length} 条笔记？`,
        onConfirm: async () => {
          await batchUnarchiveNotes(ids);
          showSnackbar(`已取消归档 ${ids.length} 条`, 'success');
          setSelectedIds(new Set());
          loadNotes();
        },
      });
    }
    setBatchConfirmOpen(true);
  };

  /* 回收站批量操作选择 */
  const handleTrashBatchRestore = () => {
    setTrashBatchChoiceOpen(false);
    const ids = [...selectedIds];
    setBatchAction({
      title: '批量恢复',
      message: `确定恢复 ${ids.length} 条笔记？将回到笔记列表。`,
      onConfirm: async () => {
        await batchRestoreNotes(ids);
        showSnackbar(`已恢复 ${ids.length} 条`, 'success');
        setSelectedIds(new Set());
        loadNotes();
      },
    });
    setBatchConfirmOpen(true);
  };

  const handleTrashBatchPermanentDelete = () => {
    setTrashBatchChoiceOpen(false);
    const ids = [...selectedIds];
    setBatchAction({
      title: '批量永久删除',
      message: `确定永久删除 ${ids.length} 条笔记？不可恢复！`,
      onConfirm: async () => {
        await batchPermanentDeleteNotes(ids);
        showSnackbar(`已删除 ${ids.length} 条`, 'success');
        setSelectedIds(new Set());
        loadNotes();
      },
    });
    setBatchConfirmOpen(true);
  };

  /* 详情 */
  const handleViewDetail = async (note: NoteRow) => {
    setDetailDialog({ open: true, note });
    setDetailLoading(true);
    setPreviewMode('preview');
    setFullscreen(false);
    setDetailImages([]);
    setDetailListItems([]);
    try {
      const r = await getNoteDetail(note.id);
      setDetailContent(r.data.content || '');
      setDetailImages(r.data.images || []);
      setDetailListItems((r.data.listItems || []).sort((a, b) => a.orderIndex - b.orderIndex));
      // 用详情接口返回的数据更新 note，包含 labelNames 和 collaborators
      setDetailDialog(prev => ({
        ...prev,
        note: {
          ...prev.note!,
          ...r.data,
          content: undefined, // content 用 detailContent 单独管理
          images: undefined, // images 用 detailImages 单独管理
          listItems: undefined, // listItems 用 detailListItems 单独管理
        },
      }));
    } catch {
      setDetailContent(note.contentPreview || '');
    } finally {
      setDetailLoading(false);
    }
  };

  /* 打印 */

  const handlePrint = () => {
    if (!detailDialog.note) return;
    const safeTitle = escapeHtml(detailDialog.note.title || '无标题');
    const safeCreatedBy = escapeHtml(detailDialog.note.createdBy);
    const safeContent = escapeHtml(detailContent);
    
    // 创建隐藏的iframe用于打印
    const iframe = document.createElement('iframe');
    iframe.style.position = 'absolute';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = 'none';
    iframe.style.left = '-9999px';
    iframe.style.top = '-9999px';
    document.body.appendChild(iframe);
    
    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!doc) {
      document.body.removeChild(iframe);
      return;
    }
    
    doc.open();
    doc.write(`<!DOCTYPE html><html><head><title>${safeTitle}</title><style>body{font-family:sans-serif;padding:40px;max-width:800px;margin:auto}h1{color:#1976d2;border-bottom:2px solid #1976d2;padding-bottom:8px}pre{background:#f5f5f5;padding:12px;border-radius:4px;overflow-x:auto}code{background:#f0f0f0;padding:2px 6px;border-radius:3px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #ddd;padding:8px 12px}th{background:#f5f5f5}blockquote{border-left:4px solid #1976d2;padding:8px 16px;background:#f5f5f5}img{max-width:100%}.meta{color:#666;font-size:14px;margin-bottom:24px}</style></head><body><h1>${safeTitle}</h1><div class="meta">创建者: ${safeCreatedBy} | ${new Date(detailDialog.note.createdAt).toLocaleString()}</div><pre>${safeContent}</pre></body></html>`);
    doc.close();
    
    // 等待内容加载完成后打印
    setTimeout(() => {
      iframe.contentWindow?.print();
      // 打印完成后移除iframe
      setTimeout(() => document.body.removeChild(iframe), 1000);
    }, 100);
  };

  /* 导出 */
  const handleExport = async (options: ExportOptions) => {
    const XLSX = await import('xlsx');
    const { saveAs } = await import('file-saver');
    let data = notes;
    if (options.range === 'all') {
      try {
        const p = { page: 0, size: total, keyword: debouncedKeyword || undefined };
      const m = { active: getAllNotes, trash: getTrashedNotes, archived: getArchivedNotes };
      data = ((await m[activeTab](p)).data.content || notes) as NoteRow[];
      } catch { /* fallback */ }
    }
    const hdr: Record<string, string> = { id: 'ID', title: '标题', contentPreview: '内容预览', folderPath: '目录路径', createdBy: '创建者', collaboratorCount: '协作者数', labelCount: '标签数', createdAt: '创建时间', updatedAt: '更新时间' };
    const val: Record<string, (n: NoteRow) => string> = { id: n => String(n.id), title: n => n.title||'', contentPreview: n => n.contentPreview||'', folderPath: n => n.folderPath||'', createdBy: n => n.createdBy, collaboratorCount: n => String(n.collaboratorCount??0), labelCount: n => String(n.labelCount??0), createdAt: n => n.createdAt?new Date(n.createdAt).toLocaleString():'', updatedAt: n => n.updatedAt?new Date(n.updatedAt).toLocaleString():'' };
    const rows = data.map(n => Object.fromEntries(options.fields.map(k => [hdr[k]||k, val[k]?.(n)??''])));
    const ws = XLSX.utils.json_to_sheet(rows);
    const dateStr = new Date().toISOString().slice(0, 10);
    if (options.format === 'csv') { const csv = XLSX.utils.sheet_to_csv(ws); saveAs(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8;'}), `笔记导出_${dateStr}.csv`); }
    else { const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, '笔记'); saveAs(new Blob([XLSX.write(wb,{bookType:'xlsx',type:'array'})],{type:'application/octet-stream'}), `笔记导出_${dateStr}.xlsx`); }
  };

  /* ==================== 辅助 ==================== */
  const totalCollaborators = notes.reduce((s, n) => s + (n.collaboratorCount||0), 0);
  const totalLabels = notes.reduce((s, n) => s + (n.labelCount||0), 0);
  const exportFields: ExportField[] = [
    { key: 'id', label: 'ID', defaultChecked: true }, { key: 'title', label: '标题', defaultChecked: true },
    { key: 'contentPreview', label: '内容预览', defaultChecked: true }, { key: 'folderPath', label: '目录路径' },
    { key: 'createdBy', label: '创建者', defaultChecked: true }, { key: 'collaboratorCount', label: '协作者数', defaultChecked: true },
    { key: 'labelCount', label: '标签数' }, { key: 'createdAt', label: '创建时间', defaultChecked: true },
    { key: 'updatedAt', label: '更新时间' },
  ];

  /* ==================== 表格列 ==================== */
  const columns = useMemo<GridColDef[]>(() => {
    const cols: GridColDef[] = [
      { field: 'id', headerName: 'ID', width: 70, renderCell: p => <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.secondary' }}>{p.value}</Typography> },
      { field: 'title', headerName: '标题', width: 260, renderCell: p => <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}><Description sx={{ fontSize: 18, color: 'primary.main', flexShrink: 0 }} /><Typography variant="body2" sx={{ fontWeight: 500 }} noWrap>{p.value||'无标题'}</Typography></Box> },
    ];
    // "全部笔记"Tab 显示状态列
    if (activeTab === 'active') {
      cols.push({
        field: 'status', headerName: '状态', width: 100, sortable: false,
        renderCell: p => {
          const r = p.row as NoteRow;
          if (r.isTrashed) return <Chip label="回收站" size="small" color="error" variant="outlined" sx={{ height: 24 }} />;
          if (r.isArchived) return <Chip label="已归档" size="small" color="info" variant="outlined" sx={{ height: 24 }} />;
          return <Chip label="正常" size="small" color="success" variant="outlined" sx={{ height: 24 }} />;
        },
      });
    }
    cols.push({ field: 'contentPreview', headerName: '内容预览', width: 250, renderCell: p => <Typography variant="body2" noWrap color="text.secondary">{p.value||'-'}</Typography> });
    cols.push(
      { field: 'folderPath', headerName: '目录路径', width: 220, renderCell: p => <Typography variant="body2" noWrap color="text.secondary" title={p.value}>{p.value || '-'}</Typography> },
      { field: 'createdBy', headerName: '创建者', width: 120, renderCell: p => <Typography variant="body2" sx={{ fontWeight: 500 }}>{p.value}</Typography> },
      { field: 'collaboratorCount', headerName: '协作者', width: 80, type: 'number', renderCell: p => <Typography variant="body2">{p.value??0}</Typography> },
      { field: 'labelCount', headerName: '标签数', width: 80, type: 'number', renderCell: p => <Typography variant="body2">{p.value??0}</Typography> },
    );
    if (activeTab === 'trash') cols.push({ field: 'trashedAt', headerName: '删除时间', width: 170, renderCell: p => <Typography variant="body2" color="text.secondary">{p.value?new Date(p.value).toLocaleString():'-'}</Typography> });
    if (activeTab === 'archived') cols.push({ field: 'archivedAt', headerName: '归档时间', width: 170, renderCell: p => <Typography variant="body2" color="text.secondary">{p.value?new Date(p.value).toLocaleString():'-'}</Typography> });
    cols.push({ field: 'createdAt', headerName: '创建时间', width: 170, renderCell: p => <Typography variant="body2" color="text.secondary">{p.value?new Date(p.value).toLocaleString():'-'}</Typography> });
    cols.push({
      field: 'actions', headerName: '操作', width: activeTab==='trash'?160:activeTab==='archived'?150:220, sortable: false,
      renderCell: (p) => {
        const r = p.row as NoteRow;
        return (
          <Stack direction="row" spacing={0.5}>
            <Tooltip title="查看详情"><IconButton size="small" aria-label="查看详情" onClick={() => handleViewDetail(r)} sx={{ '&:hover': { bgcolor: 'primary.50' } }}><Visibility fontSize="small" /></IconButton></Tooltip>
            {activeTab === 'active' && !r.isTrashed && !r.isArchived && <>
              <Tooltip title="归档"><IconButton size="small" aria-label="归档" onClick={() => handleArchive(r.id)} sx={{ '&:hover': { bgcolor: 'info.50' } }}><Archive fontSize="small" /></IconButton></Tooltip>
              <Tooltip title="移入回收站"><IconButton size="small" aria-label="移入回收站" onClick={() => handleTrash(r.id)} sx={{ '&:hover': { bgcolor: 'warning.50' } }}><Delete fontSize="small" color="warning" /></IconButton></Tooltip>
            </>}
            {activeTab === 'active' && r.isArchived && <>
              <Tooltip title="取消归档"><IconButton size="small" aria-label="取消归档" onClick={() => handleUnarchive(r.id)} sx={{ '&:hover': { bgcolor: 'success.50' } }}><Unarchive fontSize="small" color="success" /></IconButton></Tooltip>
            </>}
            {activeTab === 'active' && r.isTrashed && <>
              <Tooltip title="恢复"><IconButton size="small" aria-label="恢复笔记" onClick={() => handleRestore(r.id)} sx={{ '&:hover': { bgcolor: 'success.50' } }}><RestoreFromTrash fontSize="small" color="success" /></IconButton></Tooltip>
              <Tooltip title="永久删除"><IconButton size="small" aria-label="永久删除" onClick={() => handlePermanentDelete(r.id)} sx={{ '&:hover': { bgcolor: 'error.50' } }}><DeleteForever fontSize="small" color="error" /></IconButton></Tooltip>
            </>}
            {activeTab === 'trash' && <>
              <Tooltip title="恢复"><IconButton size="small" aria-label="恢复笔记" onClick={() => handleRestore(r.id)} sx={{ '&:hover': { bgcolor: 'success.50' } }}><RestoreFromTrash fontSize="small" color="success" /></IconButton></Tooltip>
              <Tooltip title="永久删除"><IconButton size="small" aria-label="永久删除" onClick={() => handlePermanentDelete(r.id)} sx={{ '&:hover': { bgcolor: 'error.50' } }}><DeleteForever fontSize="small" color="error" /></IconButton></Tooltip>
            </>}
            {activeTab === 'archived' && <Tooltip title="取消归档"><IconButton size="small" aria-label="取消归档" onClick={() => handleUnarchive(r.id)} sx={{ '&:hover': { bgcolor: 'success.50' } }}><Unarchive fontSize="small" color="success" /></IconButton></Tooltip>}
          </Stack>
        );
      },
    });
    return cols;
  }, [activeTab, handleViewDetail, handleArchive, handleTrash, handleRestore, handlePermanentDelete, handleUnarchive]);

  /* ==================== JSX ==================== */
  return (
    <Box>
      <Typography variant="h5" sx={{ fontWeight: 700, mb: 3 }}>笔记管理</Typography>

      {/* 统计卡片 */}
      <Box sx={{ display: 'flex', gap: 2, mb: 3, flexWrap: 'wrap' }}>
        {(activeTab === 'active' ? [
          { icon: <Description sx={{ color: 'white', fontSize: 20 }} />, bg: 'primary.main', bgLight: 'primary.50', border: 'primary.100', label: '总笔记数', value: total },
          { icon: <Group sx={{ color: 'white', fontSize: 20 }} />, bg: 'success.main', bgLight: 'success.50', border: 'success.100', label: '协作者总数', value: totalCollaborators },
          { icon: <Label sx={{ color: 'white', fontSize: 20 }} />, bg: 'warning.main', bgLight: 'warning.50', border: 'warning.100', label: '标签总数', value: totalLabels },
        ] : activeTab === 'trash' ? [
          { icon: <Delete sx={{ color: 'white', fontSize: 20 }} />, bg: 'error.main', bgLight: 'error.50', border: 'error.100', label: '回收站笔记数', value: total },
          { icon: <Group sx={{ color: 'white', fontSize: 20 }} />, bg: 'success.main', bgLight: 'success.50', border: 'success.100', label: '协作者总数', value: totalCollaborators },
          { icon: <Label sx={{ color: 'white', fontSize: 20 }} />, bg: 'warning.main', bgLight: 'warning.50', border: 'warning.100', label: '标签总数', value: totalLabels },
        ] : [
          { icon: <Archive sx={{ color: 'white', fontSize: 20 }} />, bg: 'info.main', bgLight: 'info.50', border: 'info.100', label: '归档笔记数', value: total },
          { icon: <Group sx={{ color: 'white', fontSize: 20 }} />, bg: 'success.main', bgLight: 'success.50', border: 'success.100', label: '协作者总数', value: totalCollaborators },
          { icon: <Label sx={{ color: 'white', fontSize: 20 }} />, bg: 'warning.main', bgLight: 'warning.50', border: 'warning.100', label: '标签总数', value: totalLabels },
        ]).map((c, i) => (
          <Card key={i} sx={{ flex: '1 1 180px', minWidth: 180, bgcolor: c.bgLight, border: '1px solid', borderColor: c.border }}>
            <CardContent sx={{ py: 2, '&:last-child': { pb: 2 } }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <Box sx={{ bgcolor: c.bg, borderRadius: '50%', width: 40, height: 40, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{c.icon}</Box>
                <Box>
                  <Typography variant="caption" color="text.secondary">{c.label}</Typography>
                  <Typography variant="h5" sx={{ fontWeight: 700, lineHeight: 1.2 }}>{c.value}</Typography>
                </Box>
              </Box>
            </CardContent>
          </Card>
        ))}
      </Box>

      {/* Tab */}
      <Paper sx={{ mb: 2 }} elevation={0} variant="outlined">
        <Tabs value={activeTab} onChange={(_, v) => setActiveTab(v)} sx={{ '& .MuiTab-root': { textTransform: 'none', fontWeight: 600, minHeight: 48 } }}>
          <Tab label={<Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><Description fontSize="small" /><span>全部笔记</span></Box>} value="active" />
          <Tab label={<Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><Delete fontSize="small" /><span>回收站</span></Box>} value="trash" />
          <Tab label={<Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}><Archive fontSize="small" /><span>已归档</span></Box>} value="archived" />
        </Tabs>
      </Paper>

      {/* 搜索 + 筛选 + 操作栏 */}
      <Paper sx={{ p: 2, mb: 3, display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }} elevation={0} variant="outlined">
        <TextField size="small" placeholder="搜索标题..." value={keyword} onChange={e => setKeyword(e.target.value)}
          slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search sx={{ color: 'text.disabled', fontSize: 20 }} /></InputAdornment> } }}
          sx={{ minWidth: 260, '& .MuiOutlinedInput-root': { borderRadius: 2 } }} />
        <FormControl size="small" sx={{ minWidth: 180 }}>
          <InputLabel>创建者</InputLabel>
          <Select
            value={createdBy}
            label="创建者"
            onChange={e => { setCreatedBy(e.target.value as number | ''); setPage(0); }}
            sx={{ borderRadius: 2 }}
          >
            <MenuItem value="">全部用户</MenuItem>
            {userOptions.map(u => (
              <MenuItem key={u.id} value={u.id}>{u.fullName} ({u.email})</MenuItem>
            ))}
          </Select>
        </FormControl>
        <FormControl size="small" sx={{ minWidth: 160 }}>
          <InputLabel>标签</InputLabel>
          <Select
            value={labelFilter}
            label="标签"
            onChange={e => { setLabelFilter(e.target.value as number | ''); setPage(0); }}
            sx={{ borderRadius: 2 }}
          >
            <MenuItem value="">全部标签</MenuItem>
            {labelOptions.map(l => (
              <MenuItem key={l.id} value={l.id}>{l.name}</MenuItem>
            ))}
          </Select>
        </FormControl>
        <FormControl size="small" sx={{ minWidth: 180 }}>
          <InputLabel>目录</InputLabel>
          <Select
            value={folderFilter}
            label="目录"
            onChange={e => { setFolderFilter(e.target.value as number | ''); setPage(0); }}
            sx={{ borderRadius: 2 }}
          >
            <MenuItem value="">全部目录</MenuItem>
            {folderOptions.map(f => (
              <MenuItem key={f.id} value={f.id} title={f.path}>{f.name}</MenuItem>
            ))}
          </Select>
        </FormControl>
        <FormControl size="small" sx={{ minWidth: 140 }}>
          <InputLabel>排序字段</InputLabel>
          <Select
            value={sortBy}
            label="排序字段"
            onChange={e => { setSortBy(e.target.value); setPage(0); }}
            sx={{ borderRadius: 2 }}
          >
            <MenuItem value="createdAt">创建时间</MenuItem>
            <MenuItem value="updatedAt">更新时间</MenuItem>
            <MenuItem value="title">标题</MenuItem>
            {activeTab === 'trash' && <MenuItem value="trashedAt">删除时间</MenuItem>}
            {activeTab === 'archived' && <MenuItem value="archivedAt">归档时间</MenuItem>}
          </Select>
        </FormControl>
        <FormControl size="small" sx={{ minWidth: 120 }}>
          <InputLabel>排序方向</InputLabel>
          <Select
            value={sortOrder}
            label="排序方向"
            onChange={e => { setSortOrder(e.target.value as 'asc' | 'desc'); setPage(0); }}
            sx={{ borderRadius: 2 }}
          >
            <MenuItem value="desc">降序</MenuItem>
            <MenuItem value="asc">升序</MenuItem>
          </Select>
        </FormControl>
        {(createdBy || labelFilter || folderFilter || sortBy !== (activeTab === 'trash' ? 'trashedAt' : activeTab === 'archived' ? 'archivedAt' : 'createdAt') || sortOrder !== 'desc') && (
          <Chip
            label="清除筛选"
            size="small"
            onDelete={() => { setCreatedBy(''); setLabelFilter(''); setFolderFilter(''); setSortBy(activeTab === 'trash' ? 'trashedAt' : activeTab === 'archived' ? 'archivedAt' : 'createdAt'); setSortOrder('desc'); setPage(0); }}
            icon={<ClearIcon />}
            variant="outlined"
          />
        )}
        <Box sx={{ flex: 1 }} />
        <Button variant="outlined" startIcon={<Download />} onClick={() => setExportOpen(true)} sx={{ borderRadius: 2 }}>导出</Button>
        {activeTab === 'trash' && total > 0 && <Button variant="outlined" color="error" startIcon={<DeleteSweep />} onClick={handleEmptyTrash} sx={{ borderRadius: 2 }}>清空回收站</Button>}
        {selectedIds.size > 0 && (() => {
          // 计算批量按钮文字和颜色
          let btnText = '';
          let btnColor: 'error' | 'warning' | 'info' = 'warning';
          let btnIcon = <DeleteSweep />;
          if (activeTab === 'trash') {
            btnText = `批量操作 (${selectedIds.size})`;
            btnColor = 'warning';
            btnIcon = <RestoreFromTrash />;
          } else if (activeTab === 'archived') {
            btnText = `批量取消归档 (${selectedIds.size})`;
            btnColor = 'info';
            btnIcon = <Unarchive />;
          } else {
            // 全部笔记Tab：根据选中笔记状态显示
            const selectedNotes = notes.filter(n => selectedIds.has(n.id));
            const hasTrashed = selectedNotes.some(n => n.isTrashed);
            const hasArchived = selectedNotes.some(n => n.isArchived);
            const hasActive = selectedNotes.some(n => !n.isTrashed && !n.isArchived);
            if (hasTrashed && !hasArchived && !hasActive) {
              btnText = `批量永久删除 (${selectedIds.size})`;
              btnColor = 'error';
              btnIcon = <DeleteForever />;
            } else if (hasArchived && !hasTrashed && !hasActive) {
              btnText = `批量取消归档 (${selectedIds.size})`;
              btnColor = 'info';
              btnIcon = <Unarchive />;
            } else if (hasActive && !hasTrashed && !hasArchived) {
              btnText = `批量移入回收站 (${selectedIds.size})`;
              btnColor = 'warning';
              btnIcon = <DeleteSweep />;
            } else {
              btnText = `批量操作 (${selectedIds.size})`;
              btnColor = 'warning';
              btnIcon = <DeleteSweep />;
            }
          }
          return <Button variant="contained" color={btnColor} startIcon={btnIcon} onClick={handleBatchAction} sx={{ borderRadius: 2 }}>{btnText}</Button>;
        })()}
      </Paper>

      {/* 表格 */}
      <Paper elevation={0} variant="outlined" sx={{ overflow: 'hidden' }}>
        <DataGrid
          rows={notes} columns={columns} loading={loading} rowCount={total}
          paginationMode="server" paginationModel={{ page, pageSize }}
          onPaginationModelChange={m => { setPage(m.page); setPageSize(m.pageSize); }}
          pageSizeOptions={[10, 20, 50]} checkboxSelection disableRowSelectionOnClick
          rowSelectionModel={{ type: 'include' as const, ids: selectedIds } satisfies GridRowSelectionModel}
          onRowSelectionModelChange={(model: GridRowSelectionModel) => {
            const newSelection: Set<number> = 'ids' in model ? (model.ids as Set<number>) : new Set(model as number[]);
            setSelectedIds(newSelection);
          }}
          autoHeight
          sx={{
            border: 'none',
            '& .MuiDataGrid-columnHeaders': { bgcolor: 'action.hover', borderBottom: '2px solid', borderColor: 'divider', '& .MuiDataGrid-columnHeaderTitle': { fontWeight: 700 } },
            '& .MuiDataGrid-row': { '&:nth-of-type(even)': { bgcolor: 'action.hover' }, '&:hover': { bgcolor: 'action.selected' } },
            '& .MuiDataGrid-cell': { borderColor: 'divider' },
            '& .MuiDataGrid-footerContainer': { borderTop: '1px solid', borderColor: 'divider' },
          }}
          slots={{ noRowsOverlay: () => (
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', py: 6 }}>
              {error ? (
                <>
                  <Description sx={{ fontSize: 64, color: 'error.main', mb: 1 }} />
                  <Typography variant="body1" color="error.main">加载失败</Typography>
                  <Typography variant="body2" color="text.disabled" sx={{ mb: 2 }}>{error}</Typography>
                  <Button variant="outlined" startIcon={<Refresh />} onClick={loadNotes} size="small" sx={{ borderRadius: 2 }}>重试</Button>
                </>
              ) : (
                <>
                  <Description sx={{ fontSize: 64, color: 'grey.300', mb: 1 }} />
                  <Typography variant="body1" color="text.secondary">{activeTab==='trash'?'回收站为空':activeTab==='archived'?'暂无归档笔记':'暂无笔记数据'}</Typography>
                </>
              )}
            </Box>
          ) }}
        />
      </Paper>

      {/* ===== 确认对话框 ===== */}
      {confirmAction && (
        <ConfirmDialog open={confirmOpen} title={confirmAction.title} message={confirmAction.message} confirmColor={confirmAction.color} onConfirm={doConfirm} onCancel={() => setConfirmOpen(false)} loading={confirmLoading} type={confirmAction.type} />
      )}
      <ConfirmDialog open={batchConfirmOpen} title={batchAction?.title||''} message={batchAction?.message||''} confirmColor="error" onConfirm={doBatchConfirm} onCancel={() => setBatchConfirmOpen(false)} loading={batchLoading} type="delete" />

      {/* ===== 回收站批量操作选择对话框 ===== */}
      <Dialog open={trashBatchChoiceOpen} onClose={() => setTrashBatchChoiceOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>选择批量操作</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            已选择 {selectedIds.size} 条笔记，请选择操作：
          </Typography>
          <Stack spacing={1.5}>
            <Button
              variant="outlined"
              color="success"
              startIcon={<RestoreFromTrash />}
              onClick={handleTrashBatchRestore}
              fullWidth
              sx={{ justifyContent: 'flex-start', py: 1.5 }}
            >
              <Box sx={{ textAlign: 'left' }}>
                <Typography variant="body1" sx={{ fontWeight: 600 }}>批量恢复</Typography>
                <Typography variant="caption" color="text.secondary">将笔记恢复到笔记列表</Typography>
              </Box>
            </Button>
            <Button
              variant="outlined"
              color="error"
              startIcon={<DeleteForever />}
              onClick={handleTrashBatchPermanentDelete}
              fullWidth
              sx={{ justifyContent: 'flex-start', py: 1.5 }}
            >
              <Box sx={{ textAlign: 'left' }}>
                <Typography variant="body1" sx={{ fontWeight: 600 }}>批量永久删除</Typography>
                <Typography variant="caption" color="text.secondary">不可恢复，请谨慎操作</Typography>
              </Box>
            </Button>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setTrashBatchChoiceOpen(false)}>取消</Button>
        </DialogActions>
      </Dialog>

      {/* ===== 笔记详情对话框 ===== */}
      <Dialog open={detailDialog.open} onClose={() => setDetailDialog({ open: false, note: null })} maxWidth={fullscreen ? 'lg' : 'md'} fullWidth fullScreen={fullscreen}>
        <DialogTitle component="div" sx={{ display: 'flex', alignItems: 'center', gap: 1, pb: 1 }}>
          <Description sx={{ color: 'primary.main' }} />
          <Typography variant="h6" sx={{ fontWeight: 700, flex: 1 }}>{detailDialog.note?.title || '笔记详情'}</Typography>
          {detailDialog.note?.isArchived && <Chip label="已归档" size="small" color="info" variant="outlined" />}
          {detailDialog.note?.isTrashed && <Chip label="已删除" size="small" color="error" variant="outlined" />}
          <ToggleButtonGroup value={previewMode} exclusive onChange={(_, v) => v && setPreviewMode(v)} size="small">
            <ToggleButton value="preview" sx={{ px: 1.5 }}><Visibility fontSize="small" sx={{ mr: 0.5 }} />预览</ToggleButton>
            <ToggleButton value="source" sx={{ px: 1.5 }}><Code fontSize="small" sx={{ mr: 0.5 }} />源码</ToggleButton>
          </ToggleButtonGroup>
          <Tooltip title={fullscreen ? '退出全屏' : '全屏'}>
            <IconButton aria-label={fullscreen ? '退出全屏' : '全屏'} onClick={() => setFullscreen(!fullscreen)}>{fullscreen ? <FullscreenExit /> : <Fullscreen />}</IconButton>
          </Tooltip>
          <Tooltip title="打印预览"><IconButton aria-label="打印" onClick={handlePrint}><Print /></IconButton></Tooltip>
        </DialogTitle>
        <Divider />
        <DialogContent sx={{ minHeight: fullscreen ? '80vh' : 400 }}>
          {detailLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><Typography color="text.secondary">加载中...</Typography></Box>
          ) : (
            <>
              {/* 元数据区域：标签 + 协作者 + 时间 */}
              {detailDialog.note && (
                <Box sx={{ mb: 2, display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center' }}>
                  {/* 创建者 */}
                  {detailDialog.note.createdBy && (
                    <Chip icon={<Group fontSize="small" />} label={`创建者: ${detailDialog.note.createdBy}`} size="small" variant="outlined" />
                  )}
                  {/* 目录路径 */}
                  {detailDialog.note.folderPath && (
                    <Chip icon={<Description fontSize="small" />} label={`目录: ${detailDialog.note.folderPath}`} size="small" variant="outlined" />
                  )}
                  {/* 时间 */}
                  {detailDialog.note.createdAt && (
                    <Chip label={`创建于: ${new Date(detailDialog.note.createdAt).toLocaleString()}`} size="small" variant="outlined" />
                  )}
                  {detailDialog.note.updatedAt && detailDialog.note.updatedAt !== detailDialog.note.createdAt && (
                    <Chip label={`更新于: ${new Date(detailDialog.note.updatedAt).toLocaleString()}`} size="small" variant="outlined" />
                  )}
                  {/* 标签 */}
                  {detailDialog.note.labelNames && detailDialog.note.labelNames.length > 0 && (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <Label fontSize="small" color="action" />
                      {detailDialog.note.labelNames.map((name, i) => (
                        <Chip key={i} label={name} size="small" color="primary" variant="outlined" sx={{ borderRadius: 1 }} />
                      ))}
                    </Box>
                  )}
                  {/* 协作者 */}
                  {detailDialog.note.collaborators && detailDialog.note.collaborators.length > 0 && (
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <Group fontSize="small" color="action" />
                      {detailDialog.note.collaborators.map((c) => (
                        <Chip key={c.id} label={c.name} size="small" color="secondary" variant="outlined" sx={{ borderRadius: 1 }} />
                      ))}
                    </Box>
                  )}
                </Box>
              )}
              <Divider sx={{ mb: 2 }} />
              {/* 内容区域 */}
              {previewMode === 'preview' ? (
                <MarkdownPreview content={detailContent || '暂无内容'} />
              ) : (
                <Paper variant="outlined" sx={{ p: 2, bgcolor: 'grey.50', fontFamily: 'monospace', whiteSpace: 'pre-wrap', fontSize: '0.875rem', lineHeight: 1.8, maxHeight: fullscreen ? '70vh' : 500, overflow: 'auto' }}>
                  {detailContent || '暂无内容'}
                </Paper>
              )}

              {/* 图片列表 */}
              {detailImages.length > 0 && (
                <Box sx={{ mt: 3 }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1, display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    📷 图片附件 ({detailImages.length})
                  </Typography>
                  <ImageList sx={{ width: '100%', maxHeight: 300 }} cols={3} rowHeight={164} variant="quilted">
                    {detailImages.map((img, index) => (
                      <ImageListItem key={index} sx={{ cursor: 'pointer', '&:hover': { opacity: 0.85 } }}>
                        <img
                          src={img}
                          alt={`图片 ${index + 1}`}
                          loading="lazy"
                          style={{ borderRadius: 8, objectFit: 'cover', width: '100%', height: '100%' }}
                          onClick={() => window.open(img, '_blank')}
                        />
                      </ImageListItem>
                    ))}
                  </ImageList>
                </Box>
              )}

              {/* 待办事项列表 */}
              {detailListItems.length > 0 && (
                <Box sx={{ mt: 3 }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1, display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    ✅ 待办事项 ({detailListItems.filter(i => i.isDone).length}/{detailListItems.length} 已完成)
                  </Typography>
                  <Paper variant="outlined" sx={{ borderRadius: 2 }}>
                    <List dense disablePadding>
                      {detailListItems.map((item) => (
                        <ListItem key={item.id} disablePadding divider>
                          <ListItemButton dense sx={{ py: 0.5 }}>
                            <ListItemIcon sx={{ minWidth: 36 }}>
                              <Checkbox
                                edge="start"
                                checked={item.isDone}
                                disabled
                                size="small"
                                color="primary"
                              />
                            </ListItemIcon>
                            <ListItemText
                              primary={item.content}
                              slotProps={{
                                primary: {
                                  sx: {
                                    textDecoration: item.isDone ? 'line-through' : 'none',
                                    color: item.isDone ? 'text.disabled' : 'text.primary',
                                    fontSize: '0.9rem',
                                  },
                                },
                              }}
                            />
                          </ListItemButton>
                        </ListItem>
                      ))}
                    </List>
                  </Paper>
                </Box>
              )}
            </>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setDetailDialog({ open: false, note: null })} sx={{ borderRadius: 2 }}>关闭</Button>
        </DialogActions>
      </Dialog>

      {/* ===== 导出对话框 ===== */}
      <ExportDialog open={exportOpen} onClose={() => setExportOpen(false)} onExport={handleExport} title="导出笔记数据" fields={exportFields} totalCount={total} filteredCount={notes.length} currentPageSize={pageSize} />

    </Box>
  );
}
