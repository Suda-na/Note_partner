import { useEffect, useState, useCallback, useRef } from 'react';
import {
  Grid, Typography, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Box, Card, CardContent,
  alpha, useTheme, Skeleton, ToggleButtonGroup, ToggleButton,
} from '@mui/material';
import {
  SmartToy, CheckCircle, Cancel, AttachMoney,
} from '@mui/icons-material';
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip,
  ResponsiveContainer, PieChart, Pie, Cell, Legend,
} from 'recharts';
import StatsCard from '../components/StatsCard';
import { getAIUsageStats, type AIUsageStats } from '../api/aiApi';
import { GRADIENTS, PIE_COLORS } from '../utils/constants';

const FEATURE_TYPE_LABELS: Record<string, string> = {
  summary: '笔记摘要',
  assistant: 'AI 助手',
  auto_tag: '智能标签',
  content_review: '内容审核',
  search: 'AI 搜索',
};

function getFeatureTypeLabel(item: AIUsageStats['byFeature'][number]): string {
  return item.featureTypeLabel || FEATURE_TYPE_LABELS[item.featureType] || item.featureType;
}

export default function AIUsageStats() {
  const [stats, setStats] = useState<AIUsageStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [days, setDays] = useState<7 | 30 | 90>(7);
  const theme = useTheme();

  const abortRef = useRef<AbortController | null>(null);

  const loadStats = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    try {
      const res = await getAIUsageStats(days);
      if (!controller.signal.aborted) {
        setStats(res.data);
      }
    } catch {
      if (!controller.signal.aborted) {
        setStats(null);
      }
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  }, [days]);

  useEffect(() => {
    loadStats();
    return () => {
      abortRef.current?.abort();
    };
  }, [loadStats]);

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
        <Typography color="error" variant="h6" sx={{ mb: 2 }}>暂无数据</Typography>
      </Box>
    );
  }

  return (
    <Box>
      {/* Title & Time Range Toggle */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 4 }}>
        <Typography variant="h4" sx={{ fontWeight: 800 }}>
          AI用量统计与成本监控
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
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatsCard
            title="总调用次数"
            value={stats.totalCalls ?? 0}
            icon={<SmartToy />}
            color="#6366f1"
            gradient={GRADIENTS.indigo}
            subtitle={`Token 消耗 ${stats.totalTokens?.toLocaleString() || '0'}`}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatsCard
            title="成功次数"
            value={stats.successCalls ?? 0}
            icon={<CheckCircle />}
            color="#10b981"
            gradient={GRADIENTS.emerald}
            subtitle={`成功率 ${stats.totalCalls ? (((stats.successCalls ?? 0) / stats.totalCalls) * 100).toFixed(1) : 0}%`}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatsCard
            title="失败次数"
            value={stats.failCalls ?? 0}
            icon={<Cancel />}
            color="#f43f5e"
            gradient={GRADIENTS.rose}
            subtitle={`失败率 ${stats.totalCalls ? (((stats.failCalls ?? 0) / stats.totalCalls) * 100).toFixed(1) : 0}%`}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatsCard
            title="总费用(USD)"
            value={`$${(stats.totalCost ?? 0).toFixed(4)}`}
            icon={<AttachMoney />}
            color="#3b82f6"
            gradient={GRADIENTS.blue}
            subtitle={`日均 $${stats.dailyUsage.length ? ((stats.totalCost ?? 0) / stats.dailyUsage.length).toFixed(4) : '0.0000'}`}
          />
        </Grid>
      </Grid>

      {/* Daily Usage Trend & Cost Trend */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        {/* 调用趋势 */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Card sx={{ borderRadius: 4, shadow: 2, height: '100%' }}>
            <CardContent sx={{ p: 3 }}>
              <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
                📈 每日调用趋势
              </Typography>
              {stats.dailyUsage.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <AreaChart data={stats.dailyUsage}>
                    <defs>
                      <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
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
                          {value === 'count' ? '调用次数' : value}
                        </span>
                      )}
                    />
                    <Area type="monotone" dataKey="count" stroke="#6366f1" strokeWidth={2} fill="url(#colorCount)" name="count" />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 300 }}>
                  <Typography color="text.secondary">暂无趋势数据</Typography>
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* 成本趋势 */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Card sx={{ borderRadius: 4, shadow: 2, height: '100%' }}>
            <CardContent sx={{ p: 3 }}>
              <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
                💰 每日成本趋势 (USD)
              </Typography>
              {stats.dailyUsage.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <AreaChart data={stats.dailyUsage}>
                    <defs>
                      <linearGradient id="colorCost" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={alpha(theme.palette.divider, 0.5)} />
                    <XAxis
                      dataKey="date"
                      tick={{ fontSize: 11, fill: theme.palette.text.secondary }}
                      tickFormatter={(v: string) => { const d = new Date(v); return `${d.getMonth() + 1}/${d.getDate()}`; }}
                    />
                    <YAxis
                      tick={{ fontSize: 12, fill: theme.palette.text.secondary }}
                      tickFormatter={(v: number) => `$${v.toFixed(2)}`}
                    />
                    <RechartsTooltip
                      contentStyle={{
                        borderRadius: 12,
                        border: 'none',
                        boxShadow: '0 4px 20px rgba(0,0,0,0.12)',
                        fontSize: 13,
                      }}
                      formatter={(value: any) => [`$${Number(value).toFixed(4)}`, '费用']}
                      labelFormatter={(v: any) => { const d = new Date(v); return d.toLocaleDateString('zh-CN'); }}
                    />
                    <Legend
                      iconType="circle"
                      iconSize={10}
                      formatter={(value: string) => (
                        <span style={{ color: theme.palette.text.secondary, fontSize: 13 }}>
                          {value === 'cost' ? '费用(USD)' : value === 'tokens' ? 'Token消耗' : value}
                        </span>
                      )}
                    />
                    <Area type="monotone" dataKey="cost" stroke="#3b82f6" strokeWidth={2} fill="url(#colorCost)" name="cost" />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 300 }}>
                  <Typography color="text.secondary">暂无成本数据</Typography>
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Feature Distribution PieChart */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid size={{ xs: 12, md: 6 }}>
          <Card sx={{ borderRadius: 4, shadow: 2, height: '100%' }}>
            <CardContent sx={{ p: 3 }}>
              <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
                🎯 功能类型分布
              </Typography>
              {stats.byFeature.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={stats.byFeature.map((item) => ({
                        ...item,
                        name: getFeatureTypeLabel(item),
                      }))}
                      cx="50%"
                      cy="45%"
                      innerRadius={60}
                      outerRadius={95}
                      paddingAngle={4}
                      dataKey="count"
                      nameKey="name"
                      stroke="none"
                    >
                      {stats.byFeature.map((_entry, index) => (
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
                      formatter={((value: any, name: any) => [`${value} 次`, name]) as any}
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
              ) : (
                <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 300 }}>
                  <Typography color="text.secondary">暂无功能分布数据</Typography>
                </Box>
              )}
              {/* 功能成本明细 */}
              {stats.byFeature.length > 0 && (
                <Box sx={{ mt: 2 }}>
                  {stats.byFeature.map((item, index) => (
                    <Box key={item.featureType} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', py: 0.75, borderBottom: index < stats.byFeature.length - 1 ? `1px solid ${theme.palette.divider}` : 'none' }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Box sx={{ width: 8, height: 8, borderRadius: '50%', background: PIE_COLORS[index % PIE_COLORS.length], flexShrink: 0 }} />
                        <Typography variant="body2" sx={{ fontWeight: 500 }}>{getFeatureTypeLabel(item)}</Typography>
                      </Box>
                      <Box sx={{ display: 'flex', gap: 2, alignItems: 'center' }}>
                        <Typography variant="caption" color="text.secondary">{item.count} 次</Typography>
                        <Typography variant="caption" color="text.secondary">{item.tokens?.toLocaleString() || 0} tokens</Typography>
                        <Typography variant="caption" sx={{ fontWeight: 600, color: '#3b82f6' }}>${(item.cost ?? 0).toFixed(4)}</Typography>
                      </Box>
                    </Box>
                  ))}
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>

        {/* Top Users Table */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Card sx={{ borderRadius: 4, shadow: 2, height: '100%' }}>
            <Box sx={{ p: 3, pb: 1 }}>
              <Typography variant="h6" sx={{ fontWeight: 700 }}>
                👤 用量Top用户
              </Typography>
            </Box>
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 700, color: 'text.secondary', fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.5 }}>用户</TableCell>
                    <TableCell sx={{ fontWeight: 700, color: 'text.secondary', fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.5 }}>调用次数</TableCell>
                    <TableCell sx={{ fontWeight: 700, color: 'text.secondary', fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.5 }}>Token消耗</TableCell>
                    <TableCell sx={{ fontWeight: 700, color: 'text.secondary', fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.5 }}>费用(USD)</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {stats.topUsers.map((user) => (
                    <TableRow key={user.userId} hover sx={{ '&:last-child td': { border: 0 } }}>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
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
                            {user.fullName?.[0] || user.userId}
                          </Box>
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
                        </Box>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2">{user.count?.toLocaleString() || '0'}</Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" color="text.secondary">{user.tokens?.toLocaleString() || '0'}</Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" sx={{ fontWeight: 600, color: '#3b82f6' }}>
                          ${(user.cost ?? 0).toFixed(4)}
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ))}
                  {(!stats.topUsers || stats.topUsers.length === 0) && (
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
      </Grid>
    </Box>
  );
}
