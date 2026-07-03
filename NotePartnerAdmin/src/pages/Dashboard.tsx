import { useEffect, useState, useCallback, useRef, useMemo } from 'react';
import {
  Grid, Typography, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Chip, Box, Card, CardContent,
  alpha, useTheme, Skeleton, Button, IconButton, Tooltip, Fade,
  ToggleButtonGroup, ToggleButton,
} from '@mui/material';
import {
  People, Note, Label, Login,
  AccessTime, CalendarToday, Refresh,
  FileDownload as FileDownloadIcon,
} from '@mui/icons-material';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip,
  ResponsiveContainer, PieChart, Pie, Cell, Legend, AreaChart, Area,
} from 'recharts';
import StatsCard from '../components/StatsCard';
import { getDashboardStats, getDashboardTrend, getTopNotes } from '../api/dashboardApi';
import { GRADIENTS, PIE_COLORS, formatRole } from '../utils/constants';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import { useSelector } from 'react-redux';
import type { RootState } from '../redux/store';
import { useI18n } from '../contexts/I18nContext';

interface DashboardData {
  totalUsers: number;
  activeUsers: number;
  inactiveUsers: number;
  totalNotes: number;
  totalLabels: number;
  todayNewUsers: number;
  todayNewNotes: number;
  todayLoginCount: number;
  todayUniqueLoginUsers: number;
  recentUsers: Array<{ id: number; fullName: string; email: string; role: string; profilePicture?: string; createdAt: string }>;
  recentNotes: Array<{ id: number; title: string; createdBy: string; createdAt: string }>;
}

function getGreetingKey(date: Date) {
  const h = date.getHours();
  if (h < 6) return 'lateNight';
  if (h < 12) return 'goodMorning';
  if (h < 14) return 'goodNoon';
  if (h < 18) return 'goodAfternoon';
  return 'goodEvening';
}

function formatDateTime(date: Date) {
  return date.toLocaleDateString('zh-CN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  });
}

export default function Dashboard() {
  const [stats, setStats] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => new Date());
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [trendDays, setTrendDays] = useState<7 | 30>(7);
  const [trendData, setTrendData] = useState<Array<{ date: string; newUsers: number; newNotes: number }>>([]);
  const [trendLoading, setTrendLoading] = useState(false);
  const [topNotes, setTopNotes] = useState<Array<{ id: number; title: string; createdBy: string; createdAt: string }>>([]);
  const theme = useTheme();
  const { t } = useI18n();
  const { user } = useSelector((state: RootState) => state.auth);

  // 每分钟自动刷新时间显示
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);

  const abortRef = useRef<AbortController | null>(null);
  const hasLoadedRef = useRef(false);

  const loadStats = useCallback(async (_isManualRefresh = false) => {
    // 取消上一次未完成的请求
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    // 首次加载显示骨架屏；后续刷新仅显示旋转图标
    if (!hasLoadedRef.current) setLoading(true);
    else setRefreshing(true);
    setError(null);

    try {
      const res = await getDashboardStats({ signal: controller.signal });
      if (!controller.signal.aborted) {
        setStats(res.data);
        setLastUpdated(new Date());
        hasLoadedRef.current = true;
      }
    } catch (err: any) {
      if (controller.signal.aborted) return;
      if (import.meta.env.DEV) {
        console.error('加载仪表盘数据失败', err);
      }
      const status = err?.response?.status;
      if (status === 401) {
        setError('登录已过期，请重新登录');
      } else if (status === 403) {
        setError('权限不足，无法访问仪表盘');
      } else {
        setError('加载失败，请点击重试');
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  // 首次加载 + 每60秒自动刷新
  useEffect(() => {
    loadStats();
    const timer = setInterval(() => loadStats(), 60_000);
    return () => {
      clearInterval(timer);
      abortRef.current?.abort();
    };
  }, [loadStats]);

  // 加载趋势数据
  useEffect(() => {
    setTrendLoading(true);
    getDashboardTrend(trendDays)
      .then(res => setTrendData(res.data || []))
      .catch(() => setTrendData([]))
      .finally(() => setTrendLoading(false));
  }, [trendDays]);

  // 加载热门笔记
  useEffect(() => {
    getTopNotes()
      .then(res => setTopNotes(res.data || []))
      .catch(() => setTopNotes([]));
  }, []);

  // 导出数据为Excel
  const handleExport = () => {
    if (!stats) return;
    const wb = XLSX.utils.book_new();

    // 概览数据
    const overviewData = [
      { 指标: '注册用户总数', 数值: stats.totalUsers },
      { 指标: '活跃用户', 数值: stats.activeUsers },
      { 指标: '非活跃用户', 数值: stats.inactiveUsers },
      { 指标: '笔记总数', 数值: stats.totalNotes },
      { 指标: '标签总数', 数值: stats.totalLabels },
      { 指标: '今日新注册', 数值: stats.todayNewUsers },
      { 指标: '今日新笔记', 数值: stats.todayNewNotes },
      { 指标: '今日登录次数', 数值: stats.todayLoginCount },
    ];
    const ws1 = XLSX.utils.json_to_sheet(overviewData);
    XLSX.utils.book_append_sheet(wb, ws1, '概览');

    // 趋势数据
    if (trendData.length > 0) {
      const trendExport = trendData.map(d => ({
        日期: d.date,
        新增用户: d.newUsers,
        新增笔记: d.newNotes,
      }));
      const ws2 = XLSX.utils.json_to_sheet(trendExport);
      XLSX.utils.book_append_sheet(wb, ws2, '增长趋势');
    }

    const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([wbout], { type: 'application/octet-stream' });
    saveAs(blob, `dashboard_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const barChartData = useMemo(() => stats
    ? [
        { name: '用户', 总数: stats.totalUsers, 活跃: stats.activeUsers, 今日新增: stats.todayNewUsers },
        { name: '笔记', 总数: stats.totalNotes, 今日新增: stats.todayNewNotes },
        { name: '标签', 总数: stats.totalLabels },
        { name: '登录', 今日登录: stats.todayLoginCount, 独立用户: stats.todayUniqueLoginUsers },
      ]
    : [], [stats]);

  const pieChartData = useMemo(() => stats
    ? [
        { name: '活跃用户', value: stats.activeUsers },
        { name: '非活跃用户', value: stats.inactiveUsers },
      ]
    : [], [stats]);

  if (loading) {
    return (
      <Box>
        <Skeleton variant="text" width={300} height={40} sx={{ mb: 3 }} />
        <Grid container spacing={3}>
          {[1, 2, 3, 4].map((i) => (
            <Grid size={{ xs: 12, sm: 6, md: 3 }} key={i}>
              <Skeleton variant="rounded" height={140} sx={{ borderRadius: 3 }} />
            </Grid>
          ))}
        </Grid>
      </Box>
    );
  }

  if (!stats) {
    return (
      <Box sx={{ textAlign: 'center', py: 8 }}>
        <Typography color="error" variant="h6" sx={{ mb: 2 }}>{error || '暂无数据'}</Typography>
        <Button
          variant="contained"
          startIcon={<Refresh />}
          onClick={() => loadStats(true)}
          sx={{ borderRadius: 2 }}
        >
          重新加载
        </Button>
      </Box>
    );
  }

  return (
    <Box>
      {/* Welcome Header */}
      <Box
        sx={{
          mb: 4,
          p: 3.5,
          borderRadius: 4,
          background: GRADIENTS.indigo,
          color: '#fff',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        {/* Decorative circles */}
        <Box sx={{ position: 'absolute', top: -40, right: -30, width: 160, height: 160, borderRadius: '50%', background: 'rgba(255,255,255,0.08)' }} />
        <Box sx={{ position: 'absolute', bottom: -50, right: 80, width: 120, height: 120, borderRadius: '50%', background: 'rgba(255,255,255,0.05)' }} />

        <Box sx={{ position: 'relative', zIndex: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
          <Box>
            <Typography variant="h4" sx={{ fontWeight: 800, mb: 0.5 }}>
              {t.greeting[getGreetingKey(now)]}，{user?.fullName || t.common.admin} 👋
            </Typography>
            <Typography variant="body1" sx={{ opacity: 0.85, fontWeight: 400 }}>
              {t.greeting.welcomeBack}
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 3, opacity: 0.9 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
              <CalendarToday sx={{ fontSize: 18 }} />
              <Typography variant="body2">{formatDateTime(now)}</Typography>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
              <AccessTime sx={{ fontSize: 18 }} />
              <Typography variant="body2">
                {now.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}
              </Typography>
            </Box>
            <Tooltip title={refreshing ? '刷新中...' : '刷新数据'}>
              <IconButton
                size="small"
                aria-label="刷新"
                onClick={() => loadStats(true)}
                disabled={refreshing}
                sx={{
                  color: 'rgba(255,255,255,0.9)',
                  bgcolor: 'rgba(255,255,255,0.15)',
                  '&:hover': { bgcolor: 'rgba(255,255,255,0.25)' },
                  transition: 'all 0.3s',
                }}
              >
                <Refresh sx={{ fontSize: 18, transition: 'transform 0.5s', transform: refreshing ? 'rotate(360deg)' : 'none', animation: refreshing ? 'spin 1s linear infinite' : 'none' }} />
              </IconButton>
            </Tooltip>
          </Box>
        </Box>
        {lastUpdated && (
          <Fade in>
            <Typography variant="caption" sx={{ position: 'relative', zIndex: 1, opacity: 0.7, mt: 1, display: 'block' }}>
              数据上次更新于 {lastUpdated.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}（每60秒自动刷新）
            </Typography>
          </Fade>
        )}
      </Box>

      {/* Stats Cards */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatsCard
            title="注册用户总数"
            value={stats.totalUsers}
            icon={<People />}
            color="#6366f1"
            gradient={GRADIENTS.indigo}
            subtitle={`已激活 ${stats.activeUsers} 人 / 已禁用 ${stats.inactiveUsers} 人，今日新注册 ${stats.todayNewUsers} 人`}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatsCard
            title="笔记总数"
            value={stats.totalNotes}
            icon={<Note />}
            color="#10b981"
            gradient={GRADIENTS.emerald}
            subtitle={`全部用户创建的笔记总量，今日新增 ${stats.todayNewNotes} 篇`}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatsCard
            title="标签总数"
            value={stats.totalLabels}
            icon={<Label />}
            color="#f43f5e"
            gradient={GRADIENTS.rose}
            subtitle="所有用户创建的标签总数（含重要标签）"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatsCard
            title="今日登录次数"
            value={stats.todayLoginCount}
            icon={<Login />}
            color="#3b82f6"
            gradient={GRADIENTS.blue}
            subtitle={`今日有 ${stats.todayUniqueLoginUsers ?? 0} 位独立用户登录（含Token刷新）`}
          />
        </Grid>
      </Grid>

      {/* Trend Chart */}
      <Card sx={{ borderRadius: 4, shadow: 2, mb: 4 }}>
        <CardContent sx={{ p: 3 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              📈 增长趋势
            </Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Tooltip title="导出数据为Excel">
                <IconButton size="small" onClick={handleExport} sx={{ color: 'text.secondary' }}>
                  <FileDownloadIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              <ToggleButtonGroup
                value={trendDays}
                exclusive
                onChange={(_, v) => v && setTrendDays(v)}
                size="small"
                sx={{ '& .MuiToggleButton-root': { px: 2, py: 0.5, fontSize: 12, fontWeight: 600 } }}
              >
                <ToggleButton value={7}>近7天</ToggleButton>
                <ToggleButton value={30}>近30天</ToggleButton>
              </ToggleButtonGroup>
            </Box>
          </Box>
          {trendLoading ? (
            <Skeleton variant="rounded" height={280} sx={{ borderRadius: 2 }} />
          ) : trendData.length > 0 ? (
            <ResponsiveContainer width="100%" height={280}>
              <AreaChart data={trendData}>
                <defs>
                  <linearGradient id="colorUsers" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colorNotes" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={alpha(theme.palette.divider, 0.5)} />
                <XAxis
                  dataKey="date"
                  tick={{ fontSize: 11, fill: theme.palette.text.secondary }}
                  tickFormatter={(v: string) => { const d = new Date(v); return `${d.getMonth() + 1}/${d.getDate()}`; }}
                />
                <YAxis tick={{ fontSize: 12, fill: theme.palette.text.secondary }} allowDecimals={false} />
                <RechartsTooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: 'none',
                    boxShadow: '0 4px 20px rgba(0,0,0,0.12)',
                    fontSize: 13,
                  }}
                  labelFormatter={(v: any) => { const d = new Date(v); return d.toLocaleDateString('zh-CN'); }}
                />
                <Legend
                  iconType="circle"
                  iconSize={10}
                  formatter={(value: string) => (
                    <span style={{ color: theme.palette.text.secondary, fontSize: 13 }}>
                      {value === 'newUsers' ? '新增用户' : '新增笔记'}
                    </span>
                  )}
                />
                <Area type="monotone" dataKey="newUsers" stroke="#6366f1" strokeWidth={2} fill="url(#colorUsers)" name="newUsers" />
                <Area type="monotone" dataKey="newNotes" stroke="#10b981" strokeWidth={2} fill="url(#colorNotes)" name="newNotes" />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 280 }}>
              <Typography color="text.secondary">暂无趋势数据</Typography>
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Charts Section */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid size={{ xs: 12, md: 8 }}>
          <Card sx={{ borderRadius: 4, shadow: 2, height: '100%' }}>
            <CardContent sx={{ p: 3 }}>
              <Typography variant="h6" sx={{ fontWeight: 700, mb: 3 }}>
                📊 各维度数据对比
              </Typography>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={barChartData} barGap={8}>
                  <CartesianGrid strokeDasharray="3 3" stroke={alpha(theme.palette.divider, 0.5)} />
                  <XAxis dataKey="name" tick={{ fontSize: 13, fill: theme.palette.text.secondary }} />
                  <YAxis tick={{ fontSize: 12, fill: theme.palette.text.secondary }} />
                  <RechartsTooltip
                    contentStyle={{
                      borderRadius: 12,
                      border: 'none',
                      boxShadow: '0 4px 20px rgba(0,0,0,0.12)',
                      fontSize: 13,
                    }}
                  />
                  <Bar dataKey="总数" fill="#6366f1" radius={[6, 6, 0, 0]} barSize={36} />
                  <Bar dataKey="活跃" fill="#10b981" radius={[6, 6, 0, 0]} barSize={36} />
                  <Bar dataKey="今日新增" fill="#3b82f6" radius={[6, 6, 0, 0]} barSize={36} />
                  <Bar dataKey="今日登录" fill="#f43f5e" radius={[6, 6, 0, 0]} barSize={36} />
                  <Bar dataKey="独立用户" fill="#f59e0b" radius={[6, 6, 0, 0]} barSize={36} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <Card sx={{ borderRadius: 4, shadow: 2, height: '100%' }}>
            <CardContent sx={{ p: 3 }}>
              <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
                👥 用户状态分布
              </Typography>
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={pieChartData}
                    cx="50%"
                    cy="45%"
                    innerRadius={60}
                    outerRadius={95}
                    paddingAngle={4}
                    dataKey="value"
                    stroke="none"
                  >
                    {pieChartData.map((_entry, index) => (
                      <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <RechartsTooltip
                    contentStyle={{
                      borderRadius: 12,
                      border: 'none',
                      boxShadow: '0 4px 20px rgba(0,0,0,0.12)',
                      fontSize: 13,
                    }}
                  />
                  <Legend
                    verticalAlign="bottom"
                    iconType="circle"
                    iconSize={10}
                    formatter={(value: string) => (
                      <span style={{ color: theme.palette.text.secondary, fontSize: 13 }}>{value}</span>
                    )}
                  />
                </PieChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Tables Section */}
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 6 }}>
          <Card sx={{ borderRadius: 4, shadow: 2 }}>
            <Box sx={{ p: 3, pb: 1 }}>
              <Typography variant="h6" sx={{ fontWeight: 700 }}>
                🧑 最近注册用户
              </Typography>
            </Box>
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 700, color: 'text.secondary', fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.5 }}>姓名</TableCell>
                    <TableCell sx={{ fontWeight: 700, color: 'text.secondary', fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.5 }}>邮箱</TableCell>
                    <TableCell sx={{ fontWeight: 700, color: 'text.secondary', fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.5 }}>角色</TableCell>
                    <TableCell sx={{ fontWeight: 700, color: 'text.secondary', fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.5 }}>注册时间</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {stats.recentUsers?.map((user) => (
                    <TableRow key={user.id} hover sx={{ '&:last-child td': { border: 0 } }}>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                          {user.profilePicture ? (
                            <Box
                              sx={{
                                width: 32,
                                height: 32,
                                borderRadius: '50%',
                                overflow: 'hidden',
                                flexShrink: 0,
                              }}
                            >
                              <img
                                src={user.profilePicture}
                                alt={user.fullName}
                                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                              />
                            </Box>
                          ) : (
                            <Box
                              sx={{
                                width: 32,
                                height: 32,
                                borderRadius: '50%',
                                background: GRADIENTS.indigo,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: '#fff',
                                fontSize: 13,
                                fontWeight: 700,
                                flexShrink: 0,
                              }}
                            >
                              {user.fullName?.[0] || '?'}
                            </Box>
                          )}
                          <Typography variant="body2" sx={{ fontWeight: 600 }}>
                            {user.fullName}
                          </Typography>
                        </Box>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" color="text.secondary">{user.email}</Typography>
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={formatRole(user.role)}
                          size="small"
                          sx={{
                            fontWeight: 600,
                            fontSize: 11,
                            borderRadius: 1.5,
                            ...(String(user.role) === '1' && { bgcolor: alpha('#f43f5e', 0.1), color: '#f43f5e' }),
                            ...(String(user.role) === '2' && { bgcolor: alpha('#a855f7', 0.1), color: '#c026d3' }),
                            ...(String(user.role) === '3' && { bgcolor: alpha('#6366f1', 0.1), color: '#6366f1' }),
                          }}
                        />
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" color="text.secondary">
                          {new Date(user.createdAt).toLocaleDateString('zh-CN')}
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ))}
                  {(!stats.recentUsers || stats.recentUsers.length === 0) && (
                    <TableRow>
                      <TableCell colSpan={4} align="center" sx={{ py: 4, color: 'text.secondary' }}>
                        暂无数据
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <Card sx={{ borderRadius: 4, shadow: 2 }}>
            <Box sx={{ p: 3, pb: 1 }}>
              <Typography variant="h6" sx={{ fontWeight: 700 }}>
                📝 最近创建笔记
              </Typography>
            </Box>
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 700, color: 'text.secondary', fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.5 }}>标题</TableCell>
                    <TableCell sx={{ fontWeight: 700, color: 'text.secondary', fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.5 }}>创建者</TableCell>
                    <TableCell sx={{ fontWeight: 700, color: 'text.secondary', fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.5 }}>创建时间</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {stats.recentNotes?.map((note) => (
                    <TableRow key={note.id} hover sx={{ '&:last-child td': { border: 0 } }}>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                          <Box
                            sx={{
                              width: 32,
                              height: 32,
                              borderRadius: 1.5,
                              background: GRADIENTS.emerald,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              color: '#fff',
                              flexShrink: 0,
                            }}
                          >
                            <Note sx={{ fontSize: 18 }} />
                          </Box>
                          <Typography variant="body2" sx={{ fontWeight: 600, maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {note.title}
                          </Typography>
                        </Box>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" color="text.secondary">{note.createdBy}</Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" color="text.secondary">
                          {new Date(note.createdAt).toLocaleDateString('zh-CN')}
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ))}
                  {(!stats.recentNotes || stats.recentNotes.length === 0) && (
                    <TableRow>
                      <TableCell colSpan={3} align="center" sx={{ py: 4, color: 'text.secondary' }}>
                        暂无数据
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </Card>
        </Grid>
      </Grid>

      {/* Top Notes Section */}
      {topNotes.length > 0 && (
        <Card sx={{ borderRadius: 4, shadow: 2, mt: 4 }}>
          <Box sx={{ p: 3, pb: 1 }}>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              🔥 热门笔记
            </Typography>
          </Box>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700, color: 'text.secondary', fontSize: 12 }}>标题</TableCell>
                  <TableCell sx={{ fontWeight: 700, color: 'text.secondary', fontSize: 12 }}>创建者</TableCell>
                  <TableCell sx={{ fontWeight: 700, color: 'text.secondary', fontSize: 12 }}>创建时间</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {topNotes.map((note) => (
                  <TableRow key={note.id} hover sx={{ '&:last-child td': { border: 0 } }}>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 600, maxWidth: 300, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {note.title}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" color="text.secondary">{note.createdBy}</Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" color="text.secondary">
                        {new Date(note.createdAt).toLocaleDateString('zh-CN')}
                      </Typography>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      )}
    </Box>
  );
}
