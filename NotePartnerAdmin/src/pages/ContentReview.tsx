import { useEffect, useState, useCallback } from 'react';
import {
  Typography, Paper, Box, Chip, Button, Card, CardContent,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  Dialog, DialogTitle, DialogContent, DialogActions,
  Alert, CircularProgress, Stack, Tooltip, IconButton,
  TextField, Switch, FormControlLabel, Select, MenuItem, FormControl, InputLabel, Checkbox,
} from '@mui/material';
import {
  SmartToy, CheckCircle, Cancel, Refresh, ListAlt,
  Add, Edit, Delete, AutoAwesome,
} from '@mui/icons-material';
import {
  getContentForReview, moderateContent, updateReviewStatus,
  type ContentReviewItem, type ModerationResult, getKeywordRules, type KeywordRule,
  batchModeratePending, type BatchModerateResult,
  getAllKeywordRules, createKeywordRule, updateKeywordRule, deleteKeywordRule,
} from '../api/aiApi';
import { useSnackbar } from '../hooks/useSnackbar';
import { useAdminAuth } from '../hooks/useAdminAuth';
import ConfirmDialog from '../components/ConfirmDialog';

const PAGE_SIZE = 10;

const statusConfig: Record<string, { label: string; color: 'warning' | 'success' | 'error' }> = {
  pending: { label: '待审核', color: 'warning' },
  approved: { label: '已通过', color: 'success' },
  rejected: { label: '已拒绝', color: 'error' },
};

const moderationTypeConfig: Record<string, { label: string; color: 'success' | 'warning' | 'error' | 'info' }> = {
  normal: { label: '正常', color: 'success' },
  spam: { label: '垃圾信息', color: 'warning' },
  inappropriate: { label: '不当内容', color: 'error' },
  plagiarism: { label: '抄袭', color: 'info' },
};

// 颜色映射：支持 MUI 主题色名称和自定义颜色
const colorMap: Record<string, string> = {
  warning: '#ed6c02',
  error: '#d32f2f',
  success: '#2e7d32',
  info: '#0288d1',
};

const getColorHex = (color: string): string => {
  return colorMap[color] || color;
};

const isValidMuiColor = (color: string): color is 'warning' | 'error' | 'success' | 'info' | 'default' | 'primary' | 'secondary' => {
  return ['warning', 'error', 'success', 'info', 'default', 'primary', 'secondary'].includes(color);
};



export default function ContentReview() {
  const { show: showSnackbar } = useSnackbar();
  const { isSuperAdmin } = useAdminAuth();

  const [items, setItems] = useState<ContentReviewItem[]>([]);
  const [totalPages, setTotalPages] = useState(0);
  const [totalElements, setTotalElements] = useState(0);
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [batchManualLoading, setBatchManualLoading] = useState(false);

  const [moderatingId, setModeratingId] = useState<number | null>(null);
  const [moderationResult, setModerationResult] = useState<ModerationResult | null>(null);
  const [resultDialogOpen, setResultDialogOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState<number | null>(null);
  const [keywordRulesOpen, setKeywordRulesOpen] = useState(false);
  const [keywordRules, setKeywordRules] = useState<KeywordRule[]>([]);
  const [keywordRulesLoading, setKeywordRulesLoading] = useState(false);

  // 一键AI审核
  const [batchModerating, setBatchModerating] = useState(false);
  const [batchResult, setBatchResult] = useState<BatchModerateResult | null>(null);
  const [batchResultOpen, setBatchResultOpen] = useState(false);

  // 关键词规则编辑
  const [editRuleDialogOpen, setEditRuleDialogOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<Partial<KeywordRule> | null>(null);
  const [editRuleLoading, setEditRuleLoading] = useState(false);
  const [editRuleForm, setEditRuleForm] = useState({
    ruleType: 'spam',
    title: '',
    description: '',
    keywords: '',
    color: 'warning' as string,
    enabled: true,
    sortOrder: 0,
  });

  // 确认对话框状态
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<(() => void) | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await getContentForReview(page, PAGE_SIZE);
      setItems(res.data.content || []);
      setTotalPages(res.data.totalPages || 0);
      setTotalElements(res.data.totalElements || 0);
    } catch (err: any) {
      if (import.meta.env.DEV) {
        console.error('加载审核内容失败', err);
      }
      const errorMsg = err.response?.data?.message || '加载审核内容失败，请稍后重试';
      setError(errorMsg);
    } finally {
      setLoading(false);
    }
  }, [page]);

  const loadKeywordRules = useCallback(async () => {
    setKeywordRulesLoading(true);
    try {
      const apiCall = isSuperAdmin ? getAllKeywordRules : getKeywordRules;
      const res = await apiCall();
      setKeywordRules(res.data || []);
    } catch (err: any) {
      if (import.meta.env.DEV) {
        console.error('加载关键词规则失败', err);
      }
      // 如果加载失败，使用硬编码的默认规则
      setKeywordRules([
        {
          id: 1,
          ruleType: 'spam',
          title: '垃圾广告关键词（spam）',
          description: '匹配以下关键词的内容将被标记为垃圾广告信息',
          keywords: ['免费', '优惠', '折扣', '促销', '限时', '抢购', '包邮', '代购', '微商', '加微信', '加qq'],
          color: 'warning',
          enabled: true,
          sortOrder: 1,
        },
        {
          id: 2,
          ruleType: 'inappropriate',
          title: '不当内容关键词（inappropriate）',
          description: '匹配以下关键词的内容将被标记为不当内容',
          keywords: ['暴力', '色情', '赌博', '毒品', '枪支'],
          color: 'error',
          enabled: true,
          sortOrder: 2,
        },
        {
          id: 3,
          ruleType: 'normal',
          title: '其他审核类型',
          description: '系统还支持以下审核类型（目前由AI模型判断）',
          keywords: [],
          color: 'success',
          enabled: true,
          sortOrder: 3,
        },
        {
          id: 4,
          ruleType: 'plagiarism',
          title: '其他审核类型',
          description: '系统还支持以下审核类型（目前由AI模型判断）',
          keywords: [],
          color: 'info',
          enabled: true,
          sortOrder: 4,
        },
      ]);
    } finally {
      setKeywordRulesLoading(false);
    }
  }, [isSuperAdmin]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    loadKeywordRules();
  }, [loadKeywordRules]);

  const handleModerate = async (noteId: number) => {
    setModeratingId(noteId);
    try {
      const res = await moderateContent(noteId);
      setModerationResult(res.data);
      setResultDialogOpen(true);
    } catch (err: any) {
      showSnackbar(err.response?.data?.message || 'AI审核失败', 'error');
    } finally {
      setModeratingId(null);
    }
  };

  const handleUpdateStatus = async (noteId: number, status: 'approved' | 'rejected') => {
    setActionLoading(noteId);
    try {
      await updateReviewStatus(noteId, status);
      showSnackbar(status === 'approved' ? '已通过审核' : '已拒绝', 'success');
      loadData();
    } catch (err: any) {
      showSnackbar(err.response?.data?.message || '操作失败', 'error');
    } finally {
      setActionLoading(null);
    }
  };

  const handleBatchModerate = async () => {
    setBatchModerating(true);
    try {
      const res = await batchModeratePending();
      setBatchResult(res.data);
      setBatchResultOpen(true);
      showSnackbar(`批量审核完成，共审核 ${res.data.totalModerated} 条`, 'success');
      loadData();
    } catch (err: any) {
      showSnackbar(err.response?.data?.message || '一键AI审核失败', 'error');
    } finally {
      setBatchModerating(false);
    }
  };

  const handleBatchManualReview = async (status: 'approved' | 'rejected') => {
    if (selectedIds.size === 0) {
      showSnackbar('请先选择需要操作的内容', 'warning');
      return;
    }
    setBatchManualLoading(true);
    try {
      const ids = [...selectedIds];
      await Promise.all(ids.map(id => updateReviewStatus(id, status)));
      showSnackbar(`已批量${status === 'approved' ? '通过' : '拒绝'} ${ids.length} 条内容`, 'success');
      setSelectedIds(new Set());
      loadData();
    } catch (err: any) {
      showSnackbar(err.response?.data?.message || '批量操作失败', 'error');
    } finally {
      setBatchManualLoading(false);
    }
  };

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(new Set(filteredItems.map(item => item.id)));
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

  const filteredItems = statusFilter
    ? items.filter(item => item.reviewStatus === statusFilter)
    : items;

  const openEditRuleDialog = (rule?: KeywordRule) => {
    if (rule) {
      setEditingRule(rule);
      setEditRuleForm({
        ruleType: rule.ruleType,
        title: rule.title,
        description: rule.description,
        keywords: rule.keywords.join(', '),
        color: rule.color,
        enabled: rule.enabled,
        sortOrder: rule.sortOrder,
      });
    } else {
      setEditingRule(null);
      setEditRuleForm({
        ruleType: 'spam',
        title: '',
        description: '',
        keywords: '',
        color: 'warning',
        enabled: true,
        sortOrder: 0,
      });
    }
    setEditRuleDialogOpen(true);
  };

  const handleSaveRule = async () => {
    setEditRuleLoading(true);
    const keywordList = editRuleForm.keywords
      .split(/[,，]/)
      .map((k: string) => k.trim())
      .filter((k: string) => k.length > 0);
    const payload = {
      ...editRuleForm,
      keywords: keywordList,
    };
    try {
      if (editingRule?.id) {
        await updateKeywordRule(editingRule.id, payload);
        showSnackbar('规则已更新', 'success');
      } else {
        await createKeywordRule(payload as Omit<KeywordRule, 'id'>);
        showSnackbar('规则已创建', 'success');
      }
      setEditRuleDialogOpen(false);
      loadKeywordRules();
    } catch (err: any) {
      showSnackbar(err.response?.data?.message || '保存失败', 'error');
    } finally {
      setEditRuleLoading(false);
    }
  };

  const handleDeleteRule = async (ruleId: number) => {
    setConfirmAction(() => async () => {
      try {
        await deleteKeywordRule(ruleId);
        showSnackbar('规则已删除', 'success');
        loadKeywordRules();
      } catch (err: any) {
        showSnackbar(err.response?.data?.message || '删除失败', 'error');
      } finally {
        setConfirmOpen(false);
        setConfirmAction(null);
      }
    });
    setConfirmOpen(true);
  };

  const getStatusChip = (status: string) => {
    const cfg = statusConfig[status] || statusConfig.pending;
    return <Chip label={cfg.label} size="small" color={cfg.color} variant="filled" />;
  };

  const getModerationTypeChip = (type: string) => {
    const cfg = moderationTypeConfig[type] || moderationTypeConfig.normal;
    return <Chip label={cfg.label} size="small" color={cfg.color} variant="filled" />;
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>智能内容审核</Typography>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <FormControl size="small" sx={{ minWidth: 120 }}>
            <InputLabel>审核状态</InputLabel>
            <Select
              value={statusFilter}
              label="审核状态"
              onChange={(e) => { setStatusFilter(e.target.value); setSelectedIds(new Set()); }}
            >
              <MenuItem value="">全部</MenuItem>
              <MenuItem value="pending">待审核</MenuItem>
              <MenuItem value="approved">已通过</MenuItem>
              <MenuItem value="rejected">已拒绝</MenuItem>
            </Select>
          </FormControl>
          {selectedIds.size > 0 && (
            <>
              <Button
                variant="contained"
                color="success"
                startIcon={<CheckCircle />}
                onClick={() => handleBatchManualReview('approved')}
                disabled={batchManualLoading}
                sx={{ borderRadius: 2 }}
              >
                批量通过 ({selectedIds.size})
              </Button>
              <Button
                variant="contained"
                color="error"
                startIcon={<Cancel />}
                onClick={() => handleBatchManualReview('rejected')}
                disabled={batchManualLoading}
                sx={{ borderRadius: 2 }}
              >
                批量拒绝 ({selectedIds.size})
              </Button>
            </>
          )}
          <Button
            variant="contained"
            startIcon={batchModerating ? <CircularProgress size={18} color="inherit" /> : <AutoAwesome />}
            onClick={handleBatchModerate}
            disabled={batchModerating}
            sx={{ borderRadius: 2, background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}
          >
            {batchModerating ? '审核中...' : 'AI一键审核'}
          </Button>
          <Button
            variant="outlined"
            startIcon={<ListAlt />}
            onClick={() => setKeywordRulesOpen(true)}
            sx={{ borderRadius: 2 }}
          >
            关键词规则
          </Button>
        </Stack>
      </Box>

      <Alert severity="info" sx={{ mb: 3, borderRadius: 2 }}>
        AI审核基于数据库关键词规则检测，审核结果仅供参考。
      </Alert>

      <Card sx={{ borderRadius: 4, mb: 3 }}>
        <CardContent sx={{ p: 0, '&:last-child': { pb: 0 } }}>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow sx={{ bgcolor: 'action.hover' }}>
                  <TableCell sx={{ fontWeight: 700, width: 48 }}>
                    <Checkbox
                      checked={filteredItems.length > 0 && selectedIds.size === filteredItems.length}
                      indeterminate={selectedIds.size > 0 && selectedIds.size < filteredItems.length}
                      onChange={(e) => handleSelectAll(e.target.checked)}
                      size="small"
                    />
                  </TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>标题</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>创建者</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>创建时间</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>审核状态</TableCell>
                  <TableCell sx={{ fontWeight: 700, textAlign: 'center' }}>操作</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={6}>
                      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', py: 6 }}>
                        <CircularProgress size={32} />
                        <Typography variant="body2" color="text.secondary" sx={{ ml: 2 }}>加载中...</Typography>
                      </Box>
                    </TableCell>
                  </TableRow>
                ) : error ? (
                  <TableRow>
                    <TableCell colSpan={6}>
                      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', py: 6 }}>
                        <Typography variant="body1" color="error.main" sx={{ mb: 1 }}>加载失败</Typography>
                        <Typography variant="body2" color="text.disabled" sx={{ mb: 2 }}>{error}</Typography>
                        <Button variant="outlined" startIcon={<Refresh />} onClick={loadData} size="small" sx={{ borderRadius: 2 }}>重试</Button>
                      </Box>
                    </TableCell>
                  </TableRow>
                ) : filteredItems.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6}>
                      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', py: 6 }}>
                        <SmartToy sx={{ fontSize: 64, color: 'grey.300', mb: 1 }} />
                        <Typography variant="body1" color="text.secondary">暂无待审核内容</Typography>
                      </Box>
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredItems.map((item) => (
                    <TableRow
                      key={item.id}
                      hover
                      sx={{ '&:nth-of-type(even)': { bgcolor: 'action.hover' } }}
                    >
                      <TableCell>
                        <Checkbox
                          checked={selectedIds.has(item.id)}
                          onChange={(e) => handleSelectRow(item.id, e.target.checked)}
                          size="small"
                        />
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" sx={{ fontWeight: 500 }} noWrap>
                          {item.title || '无标题'}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2">{item.createdBy}</Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" color="text.secondary">
                          {item.createdAt ? new Date(item.createdAt).toLocaleString() : '-'}
                        </Typography>
                      </TableCell>
                      <TableCell>{getStatusChip(item.reviewStatus)}</TableCell>
                      <TableCell>
                        <Stack direction="row" spacing={0.5} sx={{ justifyContent: 'center' }}>
                          <Tooltip title="AI审核">
                            <span>
                              <IconButton
                                size="small"
                                onClick={() => handleModerate(item.id)}
                                disabled={moderatingId === item.id}
                                sx={{ '&:hover': { bgcolor: 'primary.50' } }}
                              >
                                {moderatingId === item.id ? (
                                  <CircularProgress size={18} />
                                ) : (
                                  <SmartToy fontSize="small" color="primary" />
                                )}
                              </IconButton>
                            </span>
                          </Tooltip>
                          <Tooltip title="通过">
                            <span>
                              <IconButton
                                size="small"
                                onClick={() => handleUpdateStatus(item.id, 'approved')}
                                disabled={actionLoading === item.id}
                                sx={{ '&:hover': { bgcolor: 'success.50' } }}
                              >
                                <CheckCircle fontSize="small" color="success" />
                              </IconButton>
                            </span>
                          </Tooltip>
                          <Tooltip title="拒绝">
                            <span>
                              <IconButton
                                size="small"
                                onClick={() => handleUpdateStatus(item.id, 'rejected')}
                                disabled={actionLoading === item.id}
                                sx={{ '&:hover': { bgcolor: 'error.50' } }}
                              >
                                <Cancel fontSize="small" color="error" />
                              </IconButton>
                            </span>
                          </Tooltip>
                        </Stack>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </CardContent>
      </Card>

      {/* 分页 */}
      {totalPages > 1 && (
        <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 1, mt: 2 }}>
          <Button
            size="small"
            variant="outlined"
            disabled={page === 0}
            onClick={() => setPage(p => p - 1)}
            sx={{ borderRadius: 2 }}
          >
            上一页
          </Button>
          <Typography variant="body2" color="text.secondary">
            第 {page + 1} / {totalPages} 页，共 {totalElements} 条
          </Typography>
          <Button
            size="small"
            variant="outlined"
            disabled={page >= totalPages - 1}
            onClick={() => setPage(p => p + 1)}
            sx={{ borderRadius: 2 }}
          >
            下一页
          </Button>
        </Box>
      )}

      {/* AI审核结果对话框 */}
      <Dialog
        open={resultDialogOpen}
        onClose={() => setResultDialogOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
          <SmartToy color="primary" />
          AI审核结果
        </DialogTitle>
        <DialogContent>
          {moderationResult && (
            <Stack spacing={2}>
              <Box>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>笔记标题</Typography>
                <Typography variant="body1" sx={{ fontWeight: 500 }}>{moderationResult.title}</Typography>
              </Box>
              <Box>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>审核类型</Typography>
                {getModerationTypeChip(moderationResult.type)}
              </Box>
              <Box>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>置信度</Typography>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Box sx={{ flex: 1, height: 8, borderRadius: 4, bgcolor: 'grey.200', overflow: 'hidden' }}>
                    <Box
                      sx={{
                        width: `${(moderationResult.confidence || 0) * 100}%`,
                        height: '100%',
                        borderRadius: 4,
                        bgcolor: (moderationResult.type === 'normal' ? 'success.main'
                          : moderationResult.type === 'spam' ? 'warning.main'
                          : moderationResult.type === 'inappropriate' ? 'error.main'
                          : 'info.main'),
                        transition: 'width 0.3s ease',
                      }}
                    />
                  </Box>
                  <Typography variant="body2" sx={{ fontWeight: 600, minWidth: 48 }}>
                    {((moderationResult.confidence || 0) * 100).toFixed(1)}%
                  </Typography>
                </Box>
              </Box>
              <Box>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5 }}>审核原因</Typography>
                <Paper variant="outlined" sx={{ p: 1.5, bgcolor: 'grey.50', borderRadius: 2 }}>
                  <Typography variant="body2">{moderationResult.reason || '无'}</Typography>
                </Paper>
              </Box>
            </Stack>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setResultDialogOpen(false)} sx={{ borderRadius: 2 }}>关闭</Button>
          {moderationResult && (
            <>
              <Button
                variant="contained"
                color="success"
                startIcon={<CheckCircle />}
                onClick={() => {
                  setResultDialogOpen(false);
                  handleUpdateStatus(moderationResult.noteId, 'approved');
                }}
                sx={{ borderRadius: 2 }}
              >
                通过
              </Button>
              <Button
                variant="contained"
                color="error"
                startIcon={<Cancel />}
                onClick={() => {
                  setResultDialogOpen(false);
                  handleUpdateStatus(moderationResult.noteId, 'rejected');
                }}
                sx={{ borderRadius: 2 }}
              >
                拒绝
              </Button>
            </>
          )}
        </DialogActions>
      </Dialog>
      {/* 关键词规则弹窗 */}
      <Dialog
        open={keywordRulesOpen}
        onClose={() => setKeywordRulesOpen(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <ListAlt color="primary" />
            关键词审核规则
          </Box>
          {isSuperAdmin && (
            <Button
              variant="contained"
              startIcon={<Add />}
              size="small"
              onClick={() => openEditRuleDialog()}
              sx={{ borderRadius: 2 }}
            >
              新增规则
            </Button>
          )}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={3} sx={{ mt: 1 }}>
            <Alert severity="info" sx={{ borderRadius: 2 }}>
              {isSuperAdmin
                ? '您可以编辑、新增和删除关键词规则，管理员可以查看和使用这些规则。'
                : '以下为当前系统使用的关键词审核规则，AI审核基于数据库中的规则进行内容检测。'}
            </Alert>
            
            {keywordRulesLoading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', py: 4 }}>
                <CircularProgress size={32} />
                <Typography variant="body2" color="text.secondary" sx={{ ml: 2 }}>加载关键词规则...</Typography>
              </Box>
            ) : (
              keywordRules.map((rule) => (
                <Card 
                  key={rule.id} 
                  variant="outlined" 
                  sx={{ 
                    borderRadius: 2,
                    borderColor: getColorHex(rule.color),
                    borderWidth: rule.enabled ? 1 : 0.5,
                    opacity: rule.enabled ? 1 : 0.7,
                    transition: 'all 0.2s ease',
                    '&:hover': { boxShadow: 2 },
                  }}
                >
                  <CardContent>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                        <Box
                          sx={{
                            width: 8,
                            height: 40,
                            borderRadius: 4,
                            bgcolor: getColorHex(rule.color),
                          }}
                        />
                        <Box>
                          <Typography variant="h6" sx={{ fontWeight: 600, color: getColorHex(rule.color) }}>
                            {rule.title}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            类型: {moderationTypeConfig[rule.ruleType]?.label || rule.ruleType} · 排序: {rule.sortOrder}
                          </Typography>
                        </Box>
                      </Box>
                      <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
                        {!rule.enabled && (
                          <Chip label="已禁用" size="small" color="default" variant="filled" sx={{ height: 24 }} />
                        )}
                        <Chip 
                          label={moderationTypeConfig[rule.ruleType]?.label || rule.ruleType} 
                          size="small" 
                          color={isValidMuiColor(rule.color) ? rule.color : 'default'} 
                          variant="filled" 
                          sx={{ height: 24 }}
                        />
                        {isSuperAdmin && (
                          <>
                            <Tooltip title="编辑">
                              <IconButton size="small" onClick={() => openEditRuleDialog(rule)} sx={{ '&:hover': { bgcolor: 'action.hover' } }}>
                                <Edit fontSize="small" />
                              </IconButton>
                            </Tooltip>
                            <Tooltip title="删除">
                              <IconButton size="small" color="error" onClick={() => handleDeleteRule(rule.id)} sx={{ '&:hover': { bgcolor: 'error.50' } }}>
                                <Delete fontSize="small" />
                              </IconButton>
                            </Tooltip>
                          </>
                        )}
                      </Stack>
                    </Box>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 2, ml: 2 }}>
                      {rule.description}
                    </Typography>
                    {rule.keywords.length > 0 ? (
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, ml: 2 }}>
                        {rule.keywords.map((keyword) => (
                          <Chip 
                            key={keyword} 
                            label={keyword} 
                            size="small"
                            sx={{ 
                              borderColor: getColorHex(rule.color),
                              color: getColorHex(rule.color),
                              bgcolor: `${getColorHex(rule.color)}10`,
                              '&:hover': { bgcolor: `${getColorHex(rule.color)}20` },
                            }} 
                            variant="outlined" 
                          />
                        ))}
                      </Box>
                    ) : (
                      <Box sx={{ ml: 2 }}>
                        <Typography variant="body2" color="text.secondary" sx={{ fontStyle: 'italic' }}>
                          {rule.ruleType === 'normal' ? '正常内容无需关键词匹配' : 
                           rule.ruleType === 'plagiarism' ? '抄袭检测由AI模型判断' : '暂无关键词'}
                        </Typography>
                      </Box>
                    )}
                  </CardContent>
                </Card>
              ))
            )}
            
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 2 }}>
              <Typography variant="body2" color="text.secondary">
                💡 提示：关键词规则可能会根据实际需求进行调整，如有疑问请联系技术团队。
              </Typography>
            </Box>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setKeywordRulesOpen(false)} sx={{ borderRadius: 2 }}>关闭</Button>
        </DialogActions>
      </Dialog>

      {/* 编辑关键词规则弹窗 */}
      <Dialog
        open={editRuleDialogOpen}
        onClose={() => setEditRuleDialogOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 700 }}>
          {editingRule ? '编辑关键词规则' : '新增关键词规则'}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2.5} sx={{ mt: 1 }}>
            <FormControl fullWidth size="small">
              <InputLabel>规则类型</InputLabel>
              <Select
                value={editRuleForm.ruleType}
                label="规则类型"
                onChange={(e) => setEditRuleForm({ ...editRuleForm, ruleType: e.target.value })}
              >
                <MenuItem value="spam">🚫 垃圾广告 (spam)</MenuItem>
                <MenuItem value="inappropriate">⚠️ 不当内容 (inappropriate)</MenuItem>
                <MenuItem value="normal">✅ 正常内容 (normal)</MenuItem>
                <MenuItem value="plagiarism">📝 抄袭内容 (plagiarism)</MenuItem>
              </Select>
            </FormControl>

            <TextField
              label="标题"
              value={editRuleForm.title}
              onChange={(e) => setEditRuleForm({ ...editRuleForm, title: e.target.value })}
              size="small"
              fullWidth
              required
              placeholder="如：垃圾广告关键词"
            />

            <TextField
              label="描述"
              value={editRuleForm.description}
              onChange={(e) => setEditRuleForm({ ...editRuleForm, description: e.target.value })}
              size="small"
              fullWidth
              multiline
              rows={2}
              placeholder="匹配以下关键词的内容将被标记为..."
            />

            <TextField
              label="关键词（逗号分隔）"
              value={editRuleForm.keywords}
              onChange={(e) => setEditRuleForm({ ...editRuleForm, keywords: e.target.value })}
              size="small"
              fullWidth
              multiline
              rows={3}
              placeholder="免费, 优惠, 折扣, 促销"
              helperText="多个关键词用逗号分隔"
            />

            <FormControl fullWidth size="small">
              <InputLabel>标签颜色</InputLabel>
              <Select
                value={editRuleForm.color}
                label="标签颜色"
                onChange={(e) => setEditRuleForm({ ...editRuleForm, color: e.target.value })}
                renderValue={(value) => (
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Chip size="small" label={value} color={value as any} sx={{ height: 20 }} />
                    <Typography variant="body2">{value}</Typography>
                  </Box>
                )}
              >
                <MenuItem value="warning">
                  <Chip size="small" label="warning" color="warning" sx={{ height: 20, mr: 1 }} />
                  <Typography variant="body2">警告色（橙色）- 用于垃圾广告</Typography>
                </MenuItem>
                <MenuItem value="error">
                  <Chip size="small" label="error" color="error" sx={{ height: 20, mr: 1 }} />
                  <Typography variant="body2">错误色（红色）- 用于不当内容</Typography>
                </MenuItem>
                <MenuItem value="success">
                  <Chip size="small" label="success" color="success" sx={{ height: 20, mr: 1 }} />
                  <Typography variant="body2">成功色（绿色）- 用于正常内容</Typography>
                </MenuItem>
                <MenuItem value="info">
                  <Chip size="small" label="info" color="info" sx={{ height: 20, mr: 1 }} />
                  <Typography variant="body2">信息色（蓝色）- 用于其他类型</Typography>
                </MenuItem>
              </Select>
            </FormControl>

            <TextField
              label="排序序号"
              type="number"
              value={editRuleForm.sortOrder}
              onChange={(e) => setEditRuleForm({ ...editRuleForm, sortOrder: Number(e.target.value) })}
              size="small"
              fullWidth
              helperText="数字越小越靠前"
            />

            <FormControlLabel
              control={
                <Switch
                  checked={editRuleForm.enabled}
                  onChange={(e) => setEditRuleForm({ ...editRuleForm, enabled: e.target.checked })}
                  color="primary"
                />
              }
              label="启用此规则"
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setEditRuleDialogOpen(false)} sx={{ borderRadius: 2 }}>取消</Button>
          <Button
            variant="contained"
            onClick={handleSaveRule}
            disabled={editRuleLoading || !editRuleForm.title}
            sx={{ borderRadius: 2 }}
          >
            {editRuleLoading ? <CircularProgress size={20} /> : '保存'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* 批量审核结果弹窗 */}
      <Dialog
        open={batchResultOpen}
        onClose={() => setBatchResultOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
          <AutoAwesome color="primary" />
          AI一键审核结果
        </DialogTitle>
        <DialogContent>
          {batchResult && (
            <Stack spacing={2}>
              <Alert severity="success" sx={{ borderRadius: 2 }}>
                共审核 {batchResult.totalModerated} 条笔记
              </Alert>
              <Box sx={{ display: 'flex', gap: 2 }}>
                <Card variant="outlined" sx={{ flex: 1, textAlign: 'center', p: 2, borderRadius: 2 }}>
                  <Typography variant="h4" color="success.main">{batchResult.normalCount}</Typography>
                  <Typography variant="body2" color="text.secondary">正常通过</Typography>
                </Card>
                <Card variant="outlined" sx={{ flex: 1, textAlign: 'center', p: 2, borderRadius: 2 }}>
                  <Typography variant="h4" color="warning.main">{batchResult.spamCount}</Typography>
                  <Typography variant="body2" color="text.secondary">垃圾信息</Typography>
                </Card>
                <Card variant="outlined" sx={{ flex: 1, textAlign: 'center', p: 2, borderRadius: 2 }}>
                  <Typography variant="h4" color="error.main">{batchResult.inappropriateCount}</Typography>
                  <Typography variant="body2" color="text.secondary">不当内容</Typography>
                </Card>
              </Box>
              {batchResult.results.length > 0 && (
                <Box>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>审核详情：</Typography>
                  <Box sx={{ maxHeight: 300, overflow: 'auto' }}>
                    {batchResult.results.map((r) => (
                      <Box key={r.noteId} sx={{ display: 'flex', justifyContent: 'space-between', py: 0.5, borderBottom: '1px solid', borderColor: 'divider' }}>
                        <Typography variant="body2" noWrap sx={{ flex: 1 }}>{r.title || `笔记#${r.noteId}`}</Typography>
                        <Chip label={moderationTypeConfig[r.type]?.label || r.type} size="small" color={moderationTypeConfig[r.type]?.color || 'info'} sx={{ ml: 1 }} />
                      </Box>
                    ))}
                  </Box>
                </Box>
              )}
            </Stack>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setBatchResultOpen(false)} sx={{ borderRadius: 2 }}>关闭</Button>
        </DialogActions>
      </Dialog>

      {/* 删除确认对话框 */}
      <ConfirmDialog
        open={confirmOpen}
        title="删除关键词规则"
        message="确定要删除此关键词规则吗？删除后不可恢复。"
        confirmText="删除"
        confirmColor="error"
        type="delete"
        onConfirm={() => {
          if (confirmAction) confirmAction();
        }}
        onCancel={() => {
          setConfirmOpen(false);
          setConfirmAction(null);
        }}
      />
    </Box>
  );
}
