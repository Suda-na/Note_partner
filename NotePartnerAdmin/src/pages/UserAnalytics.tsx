import { useEffect, useState, useCallback, useRef } from 'react';
import {
  Grid, Typography, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Box, Card, CardContent,
  alpha, useTheme, Skeleton, ToggleButtonGroup, ToggleButton,
  Button, Alert,
} from '@mui/material';
import {
  People, TrendingUp, CalendarMonth, AutoAwesome,
} from '@mui/icons-material';
import {
  AreaChart, Area, BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip as RechartsTooltip, ResponsiveContainer, Legend, Cell,
} from 'recharts';
import StatsCard from '../components/StatsCard';
import { getUserAnalytics, analyzeRetentionWithAI } from '../api/aiApi';
import type { UserAnalytics as UserAnalyticsData } from '../api/aiApi';
import { PIE_COLORS, GRADIENTS } from '../utils/constants';
import { useI18n } from '../contexts/I18nContext';
import { useSnackbar } from '../hooks/useSnackbar';

export default function UserAnalytics() {
  const [data, setData] = useState<UserAnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [days, setDays] = useState<7 | 30 | 90>(7);
  const theme = useTheme();
  const { t } = useI18n();
  const { show: showSnackbar } = useSnackbar();
  const abortRef = useRef<AbortController | null>(null);

  const loadData = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    try {
      const res = await getUserAnalytics(days);
      if (!controller.signal.aborted) {
        setData(res.data);
      }
    } catch {
      if (!controller.signal.aborted) {
        setData(null);
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, [days]);

  useEffect(() => {
    loadData();
    return () => {
      abortRef.current?.abort();
    };
  }, [loadData]);

  if (loading) {
    return (
      <Box>
        <Skeleton variant="text" width={300} height={40} sx={{ mb: 3 }} />
        <Grid container spacing={3}>
          {[1, 2, 3].map((i) => (
            <Grid size={{ xs: 12, sm: 6, md: 4 }} key={i}>
              <Skeleton variant="rounded" height={140} sx={{ borderRadius: 3 }} />
            </Grid>
          ))}
        </Grid>
        <Skeleton variant="rounded" height={300} sx={{ borderRadius: 3, mt: 3 }} />
      </Box>
    );
  }

  if (!data) {
    return (
      <Box sx={{ textAlign: 'center', py: 8 }}>
        <Typography color="text.secondary" variant="h6">暂无数据</Typography>
      </Box>
    );
  }

  return (
    <Box>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 4 }}>
        <Typography variant="h4" sx={{ fontWeight: 800 }}>
          用户行为分析看板
        </Typography>
        <ToggleButtonGroup
          value={days}
          exclusive
          onChange={(_, v) => v && setDays(v)}
          size="small"
          sx={{ '& .MuiToggleButton-root': { px: 2, py: 0.5, fontSize: 12, fontWeight: 600 } }}
        >
          <ToggleButton value={7}>近7天</ToggleButton>
          <ToggleButton value={30}>近30天</ToggleButton>
          <ToggleButton value={90}>近90天</ToggleButton>
        </ToggleButtonGroup>
      </Box>

      {/* Stats Cards */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <StatsCard
            title="DAU（日活）"
            value={data.dau}
            icon={<People />}
            color="#6366f1"
            gradient={GRADIENTS.indigo}
            subtitle="当日活跃用户数"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <StatsCard
            title="WAU（周活）"
            value={data.wau}
            icon={<TrendingUp />}
            color="#10b981"
            gradient={GRADIENTS.emerald}
            subtitle="近7日活跃用户数"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <StatsCard
            title="MAU（月活）"
            value={data.mau}
            icon={<CalendarMonth />}
            color="#3b82f6"
            gradient={GRADIENTS.blue}
            subtitle="近30日活跃用户数"
          />
        </Grid>
      </Grid>

      {/* DAU Trend */}
      <Card sx={{ borderRadius: 4, shadow: 2, mb: 4 }}>
        <CardContent sx={{ p: 3 }}>
          <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
            📈 DAU 趋势
          </Typography>
          {data.dauTrend?.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={data.dauTrend}>
                <defs>
                  <linearGradient id="colorDAU" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0} />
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
                      {value === 'count' ? '日活用户' : value}
                    </span>
                  )}
                />
                <Area type="monotone" dataKey="count" stroke="#6366f1" strokeWidth={2} fill="url(#colorDAU)" name="count" />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 300 }}>
              <Typography color="text.secondary">暂无趋势数据</Typography>
            </Box>
          )}
        </CardContent>
      </Card>

      {/* Action Distribution & Feature Usage */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid size={{ xs: 12, md: 6 }}>
          <Card sx={{ borderRadius: 4, shadow: 2, height: '100%' }}>
            <CardContent sx={{ p: 3 }}>
              <Typography variant="h6" sx={{ fontWeight: 700, mb: 3 }}>
                📊 操作分布
              </Typography>
              {data.actionDistribution?.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={data.actionDistribution} barGap={8}>
                    <CartesianGrid strokeDasharray="3 3" stroke={alpha(theme.palette.divider, 0.5)} />
                    <XAxis dataKey="action" tick={{ fontSize: 11, fill: theme.palette.text.secondary }} />
                    <YAxis tick={{ fontSize: 12, fill: theme.palette.text.secondary }} allowDecimals={false} />
                    <RechartsTooltip
                      contentStyle={{
                        borderRadius: 12,
                        border: 'none',
                        boxShadow: '0 4px 20px rgba(0,0,0,0.12)',
                        fontSize: 13,
                      }}
                    />
                    <Bar dataKey="count" name="操作次数" radius={[6, 6, 0, 0]} barSize={36}>
                      {data.actionDistribution.map((_entry, index) => (
                        <Cell key={`action-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 300 }}>
                  <Typography color="text.secondary">暂无操作分布数据</Typography>
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <Card sx={{ borderRadius: 4, shadow: 2, height: '100%' }}>
            <CardContent sx={{ p: 3 }}>
              <Typography variant="h6" sx={{ fontWeight: 700, mb: 3 }}>
                🧩 功能使用统计
              </Typography>
              {data.featureUsage?.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={data.featureUsage} barGap={8}>
                    <CartesianGrid strokeDasharray="3 3" stroke={alpha(theme.palette.divider, 0.5)} />
                    <XAxis dataKey="feature" tick={{ fontSize: 11, fill: theme.palette.text.secondary }} />
                    <YAxis tick={{ fontSize: 12, fill: theme.palette.text.secondary }} allowDecimals={false} />
                    <RechartsTooltip
                      contentStyle={{
                        borderRadius: 12,
                        border: 'none',
                        boxShadow: '0 4px 20px rgba(0,0,0,0.12)',
                        fontSize: 13,
                      }}
                    />
                    <Bar dataKey="count" name="使用次数" fill="#10b981" radius={[6, 6, 0, 0]} barSize={36}>
                      {data.featureUsage.map((_entry, index) => (
                        <Cell key={`feature-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 300 }}>
                  <Typography color="text.secondary">暂无功能使用数据</Typography>
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Most Active Users Table */}
      <Card sx={{ borderRadius: 4, shadow: 2, mb: 4 }}>
        <Box sx={{ p: 3, pb: 1 }}>
          <Typography variant="h6" sx={{ fontWeight: 700 }}>
            🏆 最活跃用户
          </Typography>
        </Box>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell sx={{ fontWeight: 700, color: 'text.secondary', fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.5 }}>排名</TableCell>
                <TableCell sx={{ fontWeight: 700, color: 'text.secondary', fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.5 }}>{t.profile.userInfo}</TableCell>
                <TableCell sx={{ fontWeight: 700, color: 'text.secondary', fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.5 }}>操作次数</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data.mostActiveUsers?.map((user, index) => (
                <TableRow key={user.userId} hover sx={{ '&:last-child td': { border: 0 } }}>
                  <TableCell>
                    <Box
                      sx={{
                        width: 28,
                        height: 28,
                        borderRadius: '50%',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 700,
                        fontSize: 13,
                        color: '#fff',
                        background: index < 3 ? GRADIENTS.amber : alpha(theme.palette.text.secondary, 0.15),
                        ...(index === 0 && { background: GRADIENTS.indigo }),
                        ...(index === 1 && { background: GRADIENTS.emerald }),
                        ...(index === 2 && { background: GRADIENTS.rose }),
                      }}
                    >
                      {index + 1}
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Box>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {user.fullName || `用户 ${user.userId}`}
                      </Typography>
                      {user.email && (
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', lineHeight: 1.2 }}>
                          {user.email}
                        </Typography>
                      )}
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" color="text.secondary">
                      {user.count}
                    </Typography>
                  </TableCell>
                </TableRow>
              ))}
              {(!data.mostActiveUsers || data.mostActiveUsers.length === 0) && (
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

      {/* 留存率指标 */}
      <Card sx={{ borderRadius: 4, shadow: 2, mb: 4 }}>
        <CardContent sx={{ p: 3 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3 }}>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              🔄 留存率指标
            </Typography>
            <Button
              variant="outlined"
              size="small"
              startIcon={<AutoAwesome />}
              onClick={async () => {
                // AI分析留存趋势功能
                try {
                  const retentionData = data.retentionData || [];
                  const retentionSummary = data.retentionSummary;
                  
                  // 构建分析提示
                  const prompt = `请分析以下用户留存数据并提供优化建议：

留存率摘要：
- 次日留存率：${retentionSummary?.avgRetention1d || 0}%（基于${retentionSummary?.dataPoints1d || 0}天数据）
- 7日留存率：${retentionSummary?.avgRetention7d || 0}%（基于${retentionSummary?.dataPoints7d || 0}天数据）
- 30日留存率：${retentionSummary?.avgRetention30d || 0}%（基于${retentionSummary?.dataPoints30d || 0}天数据）

最近留存趋势数据：
${retentionData.slice(0, 7).map(d => 
  `${d.date}：次日${d.retention1d || 0}%，7日${d.retention7d || 0}%，30日${d.retention30d || 0}%`
).join('\n')}

请提供：
1. 当前留存率水平评估（与行业基准对比）
2. 留存率变化趋势分析
3. 可能的流失原因分析
4. 具体的优化建议（3-5条）
5. 预期提升效果`;
                  
                  // 调用后端AI分析API
                  const response = await analyzeRetentionWithAI(prompt);
                  
                  if (response.data.success) {
                    // 显示AI分析结果
                    showSnackbar(`AI分析完成，请查看控制台输出`, 'success');
                    console.log('AI分析结果:', response.data.analysis);
                  } else {
                    showSnackbar(`AI分析失败：${response.data.error || response.data.message}`, 'error');
                  }
                  
                } catch (error) {
                  console.error('AI分析失败:', error);
                  showSnackbar('AI分析功能暂时不可用，请稍后再试。', 'error');
                }
              }}
              sx={{ borderRadius: 2, textTransform: 'none' }}
            >
              AI分析留存趋势
            </Button>
          </Box>
          
          <Grid container spacing={3} sx={{ mb: 4 }}>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Box
                sx={{
                  textAlign: 'center',
                  p: 3,
                  borderRadius: 3,
                  bgcolor: alpha('#6366f1', 0.06),
                  border: '1px solid',
                  borderColor: alpha('#6366f1', 0.15),
                }}
              >
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1, fontWeight: 500 }}>
                  次日留存率 (Day 1)
                </Typography>
                <Typography variant="h3" sx={{ fontWeight: 800, color: '#6366f1' }}>
                  {data.retentionSummary?.avgRetention1d != null
                    ? `${data.retentionSummary.avgRetention1d.toFixed(1)}%`
                    : '0%'}
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
                  基于 {data.retentionSummary?.dataPoints1d || 0} 天数据
                </Typography>
              </Box>
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Box
                sx={{
                  textAlign: 'center',
                  p: 3,
                  borderRadius: 3,
                  bgcolor: alpha('#10b981', 0.06),
                  border: '1px solid',
                  borderColor: alpha('#10b981', 0.15),
                }}
              >
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1, fontWeight: 500 }}>
                  7日留存率 (Day 7)
                </Typography>
                <Typography variant="h3" sx={{ fontWeight: 800, color: '#10b981' }}>
                  {data.retentionSummary?.avgRetention7d != null
                    ? `${data.retentionSummary.avgRetention7d.toFixed(1)}%`
                    : '0%'}
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
                  基于 {data.retentionSummary?.dataPoints7d || 0} 天数据
                </Typography>
              </Box>
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Box
                sx={{
                  textAlign: 'center',
                  p: 3,
                  borderRadius: 3,
                  bgcolor: alpha('#3b82f6', 0.06),
                  border: '1px solid',
                  borderColor: alpha('#3b82f6', 0.15),
                }}
              >
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1, fontWeight: 500 }}>
                  30日留存率 (Day 30)
                </Typography>
                <Typography variant="h3" sx={{ fontWeight: 800, color: '#3b82f6' }}>
                  {data.retentionSummary?.avgRetention30d != null
                    ? `${data.retentionSummary.avgRetention30d.toFixed(1)}%`
                    : '0%'}
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
                  基于 {data.retentionSummary?.dataPoints30d || 0} 天数据
                </Typography>
              </Box>
            </Grid>
          </Grid>
          
          {/* 留存率趋势图 */}
          {data.retentionData?.length > 0 ? (
            <Box>
              <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 2 }}>
                📈 每日留存率趋势
              </Typography>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={data.retentionData}>
                  <CartesianGrid strokeDasharray="3 3" stroke={alpha(theme.palette.divider, 0.5)} />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 11, fill: theme.palette.text.secondary }}
                    tickFormatter={(v: string) => { const d = new Date(v); return `${d.getMonth() + 1}/${d.getDate()}`; }}
                  />
                  <YAxis 
                    tick={{ fontSize: 12, fill: theme.palette.text.secondary }}
                    tickFormatter={(v: number) => `${v}%`}
                    domain={[0, 100]}
                  />
                  <RechartsTooltip
                    contentStyle={{
                      borderRadius: 12,
                      border: 'none',
                      boxShadow: '0 4px 20px rgba(0,0,0,0.12)',
                      fontSize: 13,
                    }}
                    formatter={(value: any, name: any) => [`${value}%`, name]}
                    labelFormatter={(v: any) => { const d = new Date(v); return `日期: ${d.toLocaleDateString('zh-CN')}`; }}
                  />
                  <Legend
                    iconType="circle"
                    iconSize={10}
                    formatter={(value: string) => (
                      <span style={{ color: theme.palette.text.secondary, fontSize: 13 }}>
                        {value === 'retention1d' ? '次日留存' : 
                         value === 'retention7d' ? '7日留存' : 
                         value === 'retention30d' ? '30日留存' : value}
                      </span>
                    )}
                  />
                  <Line type="monotone" dataKey="retention1d" stroke="#6366f1" strokeWidth={2} dot={{ r: 3 }} name="retention1d" />
                  <Line type="monotone" dataKey="retention7d" stroke="#10b981" strokeWidth={2} dot={{ r: 3 }} name="retention7d" />
                  <Line type="monotone" dataKey="retention30d" stroke="#3b82f6" strokeWidth={2} dot={{ r: 3 }} name="retention30d" />
                </LineChart>
              </ResponsiveContainer>
            </Box>
          ) : (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 300 }}>
              <Typography color="text.secondary">暂无留存趋势数据</Typography>
            </Box>
          )}
          
          {/* 留存率说明 */}
          <Alert severity="info" sx={{ mt: 3, borderRadius: 2 }}>
            <Typography variant="body2">
              <strong>留存率说明：</strong>留存率衡量用户在首次使用后，经过一定时间再次活跃的比例。
              次日留存率反映产品初期体验，7日留存率反映用户习惯养成，30日留存率反映长期价值。
              一般行业基准：次日留存40-50%，7日留存20-30%，30日留存10-20%。
            </Typography>
          </Alert>
        </CardContent>
      </Card>
    </Box>
  );
}
