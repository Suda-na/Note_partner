import { useEffect, useState, useCallback, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Typography, Paper, Box, Chip, Button, Grid, Divider, CircularProgress,
  Avatar, Stack, Card, CardContent, TextField, IconButton, Tooltip,
  Dialog, DialogTitle, DialogContent, DialogActions, Collapse, Table, TableBody,
  TableCell, TableContainer, TableHead, TableRow,
} from '@mui/material';
import { ArrowBack, Person, Email, Badge, ToggleOn, Note, Label, CalendarToday, Update, Edit, Save, Cancel, Lock as LockIcon, ExpandMore, ExpandLess, Description } from '@mui/icons-material';
import { useSelector } from 'react-redux';
import type { RootState } from '../redux/store';
import { getUserById, updateUserStatus, updateUserInfo, resetUserPassword, approveUser, rejectUser } from '../api/usersApi';
import { getNotes } from '../api/notesApi';
import { getLabels } from '../api/labelsApi';
import ResetPasswordDialog from '../components/ResetPasswordDialog';
import { ROLE_CHIP_MAP, STATUS_MAP } from '../utils/constants';
import { useSnackbar } from '../hooks/useSnackbar';
import { getAvatarUrl } from '../utils/avatarUtils';

function InfoItem({ icon, label, value }: { icon: React.ReactNode; label: string; value: React.ReactNode }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, py: 1.5 }}>
      <Box sx={{ mt: 0.25, color: 'text.secondary', display: 'flex' }}>{icon}</Box>
      <Box sx={{ flex: 1 }}>
        <Typography variant="caption" color="text.secondary" sx={{ mb: 0.25, display: 'block' }}>{label}</Typography>
        <Box>{value}</Box>
      </Box>
    </Box>
  );
}

export default function UserDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user: currentUser } = useSelector((state: RootState) => state.auth);
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [editData, setEditData] = useState({ fullName: '', email: '' });
  const [saving, setSaving] = useState(false);
  const [resetPasswordOpen, setResetPasswordOpen] = useState(false);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const { show: showSnackbar } = useSnackbar();

  /* 关联数据 */
  const [notesExpanded, setNotesExpanded] = useState(false);
  const [labelsExpanded, setLabelsExpanded] = useState(false);
  const [userNotes, setUserNotes] = useState<any[]>([]);
  const [userLabels, setUserLabels] = useState<any[]>([]);
  const [notesLoading, setNotesLoading] = useState(false);
  const [labelsLoading, setLabelsLoading] = useState(false);
  const [notesTotal, setNotesTotal] = useState(0);
  const [labelsTotal, setLabelsTotal] = useState(0);
  const notesLoadedRef = useRef(false);
  const labelsLoadedRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);

  const loadUser = useCallback(async () => {
    if (!id) return;
    
    // 取消上一次未完成的请求
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    
    try {
      const res = await getUserById(Number(id));
      if (!controller.signal.aborted) {
        setUser(res.data);
      }
    } catch (err: any) {
      if (controller.signal.aborted) return;
      if (import.meta.env.DEV) {
        console.error('加载用户详情失败', err);
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, [id]);

  useEffect(() => {
    loadUser();
    return () => {
      abortRef.current?.abort();
    };
  }, [loadUser]);

  const loadUserNotes = async () => {
    if (!id || notesLoadedRef.current) return;
    setNotesLoading(true);
    try {
      const res = await getNotes({ page: 0, size: 10, createdBy: Number(id) });
      setUserNotes(res.data.content || []);
      setNotesTotal(res.data.totalElements || 0);
      notesLoadedRef.current = true;
    } catch (err) {
      if (import.meta.env.DEV) {
        console.error('加载用户笔记失败', err);
      }
    } finally {
      setNotesLoading(false);
    }
  };

  const loadUserLabels = async () => {
    if (!id || labelsLoadedRef.current) return;
    setLabelsLoading(true);
    try {
      const res = await getLabels();
      // 后端可能不支持 userId 筛选，在前端过滤
      const allLabels = res.data || [];
      const filtered = allLabels.filter((l: any) => l.userId === Number(id));
      setUserLabels(filtered);
      setLabelsTotal(filtered.length);
      labelsLoadedRef.current = true;
    } catch (err) {
      if (import.meta.env.DEV) {
        console.error('加载用户标签失败', err);
      }
    } finally {
      setLabelsLoading(false);
    }
  };

  const handleNotesExpand = () => {
    const next = !notesExpanded;
    setNotesExpanded(next);
    if (next && userNotes.length === 0) loadUserNotes();
  };

  const handleLabelsExpand = () => {
    const next = !labelsExpanded;
    setLabelsExpanded(next);
    if (next && userLabels.length === 0) loadUserLabels();
  };

  const handleEditStart = () => {
    setEditData({ fullName: user.fullName, email: user.email });
    setEditing(true);
  };

  const handleEditCancel = () => {
    setEditing(false);
    setEditData({ fullName: '', email: '' });
  };

  const handleEditSave = async () => {
    if (!user) return;
    
    // 验证邮箱格式
    const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!EMAIL_REGEX.test(editData.email)) {
      showSnackbar('请输入有效的邮箱地址', 'error');
      return;
    }
    
    // 验证姓名长度
    if (editData.fullName.trim().length < 2 || editData.fullName.trim().length > 50) {
      showSnackbar('姓名长度需在2-50个字符之间', 'error');
      return;
    }
    
    setSaving(true);
    try {
      await updateUserInfo(user.id, editData);
      showSnackbar('用户信息更新成功', 'success');
      setEditing(false);
      loadUser();
    } catch (err: any) {
      showSnackbar(err.response?.data?.message || '更新失败', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!user) return;
    const newStatus = user.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      await updateUserStatus(user.id, newStatus);
      showSnackbar(`用户已${newStatus === 'ACTIVE' ? '启用' : '禁用'}`, 'success');
      loadUser();
    } catch (err: any) {
      showSnackbar(err.response?.data?.message || '操作失败', 'error');
    }
  };

  const handleResetPassword = async (newPassword: string, forceChange: boolean) => {
    if (!user) return;
    try {
      await resetUserPassword(user.id, { newPassword, forceChange });
      showSnackbar('密码重置成功，新密码已生效', 'success');
    } catch (err: any) {
      showSnackbar(err.response?.data?.message || '密码重置失败', 'error');
    }
  };

  const handleApprove = async () => {
    if (!user) return;
    try {
      await approveUser(user.id);
      showSnackbar('用户已批准', 'success');
      loadUser();
    } catch (err: any) {
      showSnackbar(err.response?.data?.message || '审批失败', 'error');
    }
  };

  const handleReject = () => {
    setRejectDialogOpen(true);
    setRejectReason('');
  };

  const handleRejectSubmit = async () => {
    if (!user || !rejectReason.trim()) return;
    try {
      await rejectUser(user.id, rejectReason);
      showSnackbar('用户已拒绝', 'success');
      setRejectDialogOpen(false);
      setRejectReason('');
      loadUser();
    } catch (err: any) {
      showSnackbar(err.response?.data?.message || '拒绝失败', 'error');
    }
  };

  if (loading) {
    return <Box sx={{ display: 'flex', justifyContent: 'center', mt: 8 }}><CircularProgress /></Box>;
  }

  if (!user) {
    return (
      <Box sx={{ textAlign: 'center', py: 8 }}>
        <Person sx={{ fontSize: 64, color: 'grey.300', mb: 1 }} />
        <Typography variant="h6" color="text.secondary">用户不存在</Typography>
      </Box>
    );
  }

  const isViewedUserSuperAdmin = user.role === '1';
  const isCurrentUserSuperAdmin = currentUser?.role === '1';

  const role = ROLE_CHIP_MAP[user.role] || { label: user.role, color: 'default' as const };

  return (
    <Box>
      {/* 顶部导航 */}
      <Box sx={{ display: 'flex', alignItems: 'center', mb: 3 }}>
        <Button
          startIcon={<ArrowBack />}
          onClick={() => navigate('/admin/users')}
          sx={{ mr: 2, borderRadius: 2, color: 'text.secondary' }}
        >
          返回列表
        </Button>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>用户详情</Typography>
      </Box>

      {/* 用户头像和基本信息卡片 */}
      <Paper sx={{ p: 3, mb: 3 }} variant="outlined" elevation={0}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 3, flexWrap: 'wrap' }}>
          <Avatar
            src={getAvatarUrl(user.profilePicture)}
            sx={{
              width: 72, height: 72, fontSize: 28, fontWeight: 700,
              bgcolor: 'primary.main',
            }}
          >
            {user.fullName?.charAt(0) || '?'}
          </Avatar>
          <Box sx={{ flex: 1, minWidth: 200 }}>
            {editing ? (
              <Stack spacing={2}>
                <TextField
                  label="姓名"
                  value={editData.fullName}
                  onChange={(e) => setEditData({ ...editData, fullName: e.target.value })}
                  size="small"
                  fullWidth
                />
                <TextField
                  label="邮箱"
                  value={editData.email}
                  onChange={(e) => setEditData({ ...editData, email: e.target.value })}
                  size="small"
                  fullWidth
                />
              </Stack>
            ) : (
              <>
                <Typography variant="h5" sx={{ fontWeight: 700 }}>{user.fullName}</Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{user.email}</Typography>
              </>
            )}
            <Stack direction="row" spacing={1} sx={{ mt: 1 }}>
              <Chip label={role.label} size="small" color={role.color} />
              <Chip
                label={STATUS_MAP[user.status]?.label || user.status}
                size="small"
                color={STATUS_MAP[user.status]?.color || 'default'}
                variant={user.status === 'ACTIVE' ? 'filled' : 'outlined'}
              />
            </Stack>
          </Box>
          <Stack direction="row" spacing={1}>
            {editing ? (
              <>
                <Button
                  variant="outlined"
                  onClick={handleEditCancel}
                  startIcon={<Cancel />}
                  sx={{ borderRadius: 2 }}
                >
                  取消
                </Button>
                <Button
                  variant="contained"
                  onClick={handleEditSave}
                  startIcon={<Save />}
                  disabled={saving}
                  sx={{ borderRadius: 2 }}
                >
                  {saving ? '保存中...' : '保存'}
                </Button>
              </>
            ) : (
              <>
                <Tooltip title="编辑信息">
                  <IconButton onClick={handleEditStart} color="primary">
                    <Edit />
                  </IconButton>
                </Tooltip>
                {(!isViewedUserSuperAdmin || isCurrentUserSuperAdmin) && (
                  <>
                    <Button
                      variant="outlined"
                      color="warning"
                      onClick={() => setResetPasswordOpen(true)}
                      startIcon={<LockIcon />}
                      sx={{ borderRadius: 2, px: 3, py: 1 }}
                    >
                      重置密码
                    </Button>
                    {user.status === 'PENDING' && (
                      <>
                        <Button
                          variant="contained"
                          color="success"
                          onClick={handleApprove}
                          startIcon={<ToggleOn />}
                          sx={{ borderRadius: 2, px: 3, py: 1 }}
                        >
                          批准注册
                        </Button>
                        <Button
                          variant="outlined"
                          color="error"
                          onClick={handleReject}
                          startIcon={<Cancel />}
                          sx={{ borderRadius: 2, px: 3, py: 1 }}
                        >
                          拒绝注册
                        </Button>
                      </>
                    )}
                    {user.status !== 'PENDING' && (
                      <Button
                        variant="contained"
                        color={user.status === 'ACTIVE' ? 'error' : 'success'}
                        onClick={handleToggleStatus}
                        startIcon={<ToggleOn />}
                        sx={{ borderRadius: 2, px: 3, py: 1 }}
                      >
                        {user.status === 'ACTIVE' ? '禁用用户' : '启用用户'}
                      </Button>
                    )}
                  </>
                )}
              </>
            )}
          </Stack>
        </Box>
      </Paper>

      {/* 详细信息卡片 */}
      <Grid container spacing={3}>
        {/* 基本信息 */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Paper sx={{ p: 3, height: '100%' }} variant="outlined" elevation={0}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1, color: 'primary.main' }}>基本信息</Typography>
            <Divider sx={{ mb: 1 }} />
            <InfoItem icon={<Person fontSize="small" />} label="用户 ID" value={<Typography variant="body1" sx={{ fontWeight: 500 }}>{user.id}</Typography>} />
            <InfoItem icon={<Badge fontSize="small" />} label="姓名" value={<Typography variant="body1" sx={{ fontWeight: 500 }}>{user.fullName}</Typography>} />
            <InfoItem icon={<Email fontSize="small" />} label="邮箱" value={<Typography variant="body1" sx={{ fontWeight: 500 }}>{user.email}</Typography>} />
            <InfoItem
              icon={<Badge fontSize="small" />}
              label="角色"
              value={<Chip label={role.label} size="small" color={role.color} />}
            />
            <InfoItem
              icon={<ToggleOn fontSize="small" />}
              label="状态"
              value={<Chip label={STATUS_MAP[user.status]?.label || user.status} size="small" color={STATUS_MAP[user.status]?.color || 'default'} variant={user.status === 'ACTIVE' ? 'filled' : 'outlined'} />}
            />
          </Paper>
        </Grid>

        {/* 统计信息 */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Paper sx={{ p: 3, height: '100%' }} variant="outlined" elevation={0}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1, color: 'primary.main' }}>数据统计</Typography>
            <Divider sx={{ mb: 2 }} />
            <Stack direction="row" spacing={2}>
              <Card sx={{ flex: 1, bgcolor: 'primary.50', border: '1px solid', borderColor: 'primary.100', boxShadow: 'none' }}>
                <CardContent sx={{ textAlign: 'center', py: 2, '&:last-child': { pb: 2 } }}>
                  <Note sx={{ color: 'primary.main', mb: 0.5 }} />
                  <Typography variant="h4" sx={{ fontWeight: 700 }}>{user.noteCount ?? 0}</Typography>
                  <Typography variant="caption" color="text.secondary">笔记数</Typography>
                </CardContent>
              </Card>
              <Card sx={{ flex: 1, bgcolor: 'warning.50', border: '1px solid', borderColor: 'warning.100', boxShadow: 'none' }}>
                <CardContent sx={{ textAlign: 'center', py: 2, '&:last-child': { pb: 2 } }}>
                  <Label sx={{ color: 'warning.main', mb: 0.5 }} />
                  <Typography variant="h4" sx={{ fontWeight: 700 }}>{user.labelCount ?? 0}</Typography>
                  <Typography variant="caption" color="text.secondary">标签数</Typography>
                </CardContent>
              </Card>
            </Stack>
            <Box sx={{ mt: 2 }}>
              <InfoItem
                icon={<CalendarToday fontSize="small" />}
                label="注册时间"
                value={<Typography variant="body1" sx={{ fontWeight: 500 }}>{user.createdAt ? new Date(user.createdAt).toLocaleString() : '-'}</Typography>}
              />
              <InfoItem
                icon={<Update fontSize="small" />}
                label="更新时间"
                value={<Typography variant="body1" sx={{ fontWeight: 500 }}>{user.updatedAt ? new Date(user.updatedAt).toLocaleString() : '-'}</Typography>}
              />
            </Box>
          </Paper>
        </Grid>
      </Grid>

      {/* 该用户的笔记 */}
      <Paper sx={{ mt: 3 }} variant="outlined" elevation={0}>
        <Box
          sx={{ p: 2, display: 'flex', alignItems: 'center', cursor: 'pointer', '&:hover': { bgcolor: 'grey.50' } }}
          onClick={handleNotesExpand}
        >
          <Note sx={{ color: 'primary.main', mr: 1.5 }} />
          <Typography variant="subtitle1" sx={{ fontWeight: 700, flex: 1 }}>
            该用户的笔记 ({user.noteCount ?? notesTotal})
          </Typography>
          <IconButton size="small">
            {notesExpanded ? <ExpandLess /> : <ExpandMore />}
          </IconButton>
        </Box>
        <Collapse in={notesExpanded}>
          <Divider />
          <Box sx={{ p: 2 }}>
            {notesLoading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}><CircularProgress size={28} /></Box>
            ) : userNotes.length === 0 ? (
              <Box sx={{ textAlign: 'center', py: 3 }}>
                <Description sx={{ fontSize: 40, color: 'grey.300', mb: 1 }} />
                <Typography variant="body2" color="text.secondary">该用户暂无笔记</Typography>
              </Box>
            ) : (
              <>
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell sx={{ fontWeight: 700, color: 'text.secondary', fontSize: 12 }}>ID</TableCell>
                        <TableCell sx={{ fontWeight: 700, color: 'text.secondary', fontSize: 12 }}>标题</TableCell>
                        <TableCell sx={{ fontWeight: 700, color: 'text.secondary', fontSize: 12 }}>创建时间</TableCell>
                        <TableCell sx={{ fontWeight: 700, color: 'text.secondary', fontSize: 12 }}>更新时间</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {userNotes.map((note: any) => (
                        <TableRow key={note.id} hover>
                          <TableCell><Typography variant="body2" sx={{ fontWeight: 600, color: 'text.secondary' }}>{note.id}</Typography></TableCell>
                          <TableCell><Typography variant="body2" noWrap sx={{ maxWidth: 300 }}>{note.title || '无标题'}</Typography></TableCell>
                          <TableCell><Typography variant="body2" color="text.secondary">{note.createdAt ? new Date(note.createdAt).toLocaleString() : '-'}</Typography></TableCell>
                          <TableCell><Typography variant="body2" color="text.secondary">{note.updatedAt ? new Date(note.updatedAt).toLocaleString() : '-'}</Typography></TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
                {notesTotal > 10 && (
                  <Box sx={{ mt: 1, textAlign: 'center' }}>
                    <Button size="small" onClick={() => navigate('/admin/notes')}>
                      查看全部 {notesTotal} 条笔记
                    </Button>
                  </Box>
                )}
              </>
            )}
          </Box>
        </Collapse>
      </Paper>

      {/* 该用户的标签 */}
      <Paper sx={{ mt: 2 }} variant="outlined" elevation={0}>
        <Box
          sx={{ p: 2, display: 'flex', alignItems: 'center', cursor: 'pointer', '&:hover': { bgcolor: 'grey.50' } }}
          onClick={handleLabelsExpand}
        >
          <Label sx={{ color: 'warning.main', mr: 1.5 }} />
          <Typography variant="subtitle1" sx={{ fontWeight: 700, flex: 1 }}>
            该用户的标签 ({user.labelCount ?? labelsTotal})
          </Typography>
          <IconButton size="small">
            {labelsExpanded ? <ExpandLess /> : <ExpandMore />}
          </IconButton>
        </Box>
        <Collapse in={labelsExpanded}>
          <Divider />
          <Box sx={{ p: 2 }}>
            {labelsLoading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}><CircularProgress size={28} /></Box>
            ) : userLabels.length === 0 ? (
              <Box sx={{ textAlign: 'center', py: 3 }}>
                <Label sx={{ fontSize: 40, color: 'grey.300', mb: 1 }} />
                <Typography variant="body2" color="text.secondary">该用户暂无标签</Typography>
              </Box>
            ) : (
              <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                {userLabels.map((label: any) => (
                  <Chip
                    key={label.id}
                    label={label.name}
                    size="small"
                    variant="outlined"
                    sx={{ fontWeight: 500 }}
                  />
                ))}
              </Box>
            )}
          </Box>
        </Collapse>
      </Paper>

      {/* 重置密码对话框 */}
      <ResetPasswordDialog
        open={resetPasswordOpen}
        onClose={() => setResetPasswordOpen(false)}
        onConfirm={handleResetPassword}
        userName={user.fullName}
        userEmail={user.email}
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
