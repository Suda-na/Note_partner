import { useState, useEffect, useCallback } from 'react';
import {
  Box, Typography, Paper, Grid, alpha, useTheme,
  CircularProgress, Chip, Stack, Avatar, keyframes,
  LinearProgress, Tooltip, IconButton,
} from '@mui/material';
import {
  Label as LabelIcon, Star, TrendingUp, BarChart as BarChartIcon,
  PieChart as PieChartIcon, Timeline, Refresh, CalendarToday,
  AutoAwesome, LocalOffer,
} from '@mui/icons-material';
import StatsCard from './StatsCard';
import { getLabelStatistics, type LabelStatisticsResponse } from '../api/labelsApi';

/* ── Animations ── */
const fadeInUp = keyframes`
  from { opacity: 0; transform: translateY(16px); }
  to   { opacity: 1; transform: translateY(0); }
`;
const scaleIn = keyframes`
  from { opacity: 0; transform: scale(0.9); }
  to   { opacity: 1; transform: scale(1); }
`;

/* ── Types ── */
// Use the API response type directly — topLabels/recentLabels include isImportant + noteCount
type StatisticsData = LabelStatisticsResponse;

/* ── Ranking medal colors ── */
const MEDAL_COLORS = ['#F59E0B', '#94A3B8', '#CD7F32'];

export default function LabelStatistics() {
  const theme = useTheme();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<StatisticsData | null>(null);
  const [error, setError] = useState('');

  const loadStatistics = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getLabelStatistics();
      setData(res.data);
    } catch (err: any) {
      if (import.meta.env.DEV) console.error('加载标签统计失败', err);
      setError(err.response?.data?.message || '加载统计数据失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadStatistics(); }, [loadStatistics]);

  /* ── Loading / Error / Empty ── */
  if (loading) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: 320, gap: 2 }}>
        <CircularProgress size={44} thickness={4} />
        <Typography variant="body2" color="text.secondary">加载统计数据中…</Typography>
      </Box>
    );
  }

  if (error) {
    return (
      <Paper sx={{ p: 4, textAlign: 'center', borderRadius: 3 }} elevation={0} variant="outlined">
        <BarChartIcon sx={{ fontSize: 56, color: 'error.light', mb: 1 }} />
        <Typography color="error" sx={{ mb: 2 }}>{error}</Typography>
        <IconButton onClick={loadStatistics} color="primary" size="small"><Refresh /></IconButton>
      </Paper>
    );
  }

  if (!data) return null;

  /* ── Derived values ── */
  const totalDist = data.distribution.important + data.distribution.normal;
  const impPct = totalDist > 0 ? Math.round((data.distribution.important / totalDist) * 100) : 0;
  const norPct = 100 - impPct;
  const avgPerLabel = data.totalLabels > 0 ? Math.round(data.totalNotes / data.totalLabels) : 0;
  const maxNoteCount = data.topLabels.length > 0 ? Math.max(...data.topLabels.map(l => l.noteCount)) : 1;

  return (
    <Box>
      {/* ── Summary Stats Cards ── */}
      <Grid container spacing={2.5} sx={{ mb: 3.5 }}>
        {[
          { title: '总标签数', value: data.totalLabels, icon: <LabelIcon />, color: '#6366f1' },
          { title: '关联笔记总数', value: data.totalNotes, icon: <TrendingUp />, color: '#10b981' },
          { title: '重要标签', value: data.distribution.important, icon: <Star />, color: '#f59e0b' },
          { title: '平均笔记/标签', value: avgPerLabel, icon: <BarChartIcon />, color: '#3b82f6' },
        ].map((card, i) => (
          <Grid size={{ xs: 12, sm: 6, md: 3 }} key={card.title}>
            <Box sx={{ animation: `${fadeInUp} 0.45s ease-out ${i * 0.08}s both` }}>
              <StatsCard title={card.title} value={card.value} icon={card.icon} color={card.color} />
            </Box>
          </Grid>
        ))}
      </Grid>

      <Grid container spacing={3}>
        {/* ════════════ LEFT COLUMN ════════════ */}
        <Grid size={{ xs: 12, md: 7 }}>
          {/* ── Ranking Section ── */}
          <Paper
            elevation={0}
            variant="outlined"
            sx={{
              borderRadius: 3,
              overflow: 'hidden',
              animation: `${fadeInUp} 0.5s ease-out 0.35s both`,
            }}
          >
            {/* Section Header with gradient */}
            <Box sx={{
              background: `linear-gradient(135deg, ${alpha(theme.palette.primary.main, 0.08)}, ${alpha(theme.palette.primary.light, 0.04)})`,
              px: 3, py: 2,
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              borderBottom: '1px solid', borderColor: 'divider',
            }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                <Avatar sx={{ width: 36, height: 36, bgcolor: 'primary.main', borderRadius: 2 }}>
                  <BarChartIcon sx={{ fontSize: 20 }} />
                </Avatar>
                <Box>
                  <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1.3 }}>标签使用排名</Typography>
                  <Typography variant="caption" color="text.secondary">按关联笔记数量排序</Typography>
                </Box>
              </Box>
              <Chip label={`共 ${data.topLabels.length} 个`} size="small" variant="outlined" color="primary" />
            </Box>

            <Box sx={{ p: 2.5 }}>
              {data.topLabels.length > 0 ? (
                <Stack spacing={0.5}>
                  {data.topLabels.map((label, idx) => {
                    const pct = maxNoteCount > 0 ? (label.noteCount / maxNoteCount) * 100 : 0;
                    const isMedal = idx < 3;
                    return (
                      <Box
                        key={label.id}
                        sx={{
                          display: 'flex', alignItems: 'center', gap: 1.5, p: 1.5,
                          borderRadius: 2,
                          transition: 'all 0.2s ease',
                          '&:hover': {
                            bgcolor: alpha(theme.palette.primary.main, 0.04),
                            transform: 'translateX(4px)',
                          },
                        }}
                      >
                        {/* Rank Badge */}
                        <Box sx={{
                          width: 28, height: 28, borderRadius: '8px',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          fontWeight: 800, fontSize: 13,
                          ...(isMedal ? {
                            background: `linear-gradient(135deg, ${MEDAL_COLORS[idx]}, ${MEDAL_COLORS[idx]}cc)`,
                            color: '#fff',
                            boxShadow: `0 2px 8px ${MEDAL_COLORS[idx]}44`,
                          } : {
                            bgcolor: 'grey.100', color: 'text.secondary',
                          }),
                        }}>
                          {idx + 1}
                        </Box>

                        {/* Label Info */}
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 0.5 }}>
                            <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
                              {label.name}
                            </Typography>
                            {label.isImportant && (
                              <Star sx={{ fontSize: 14, color: 'warning.main' }} />
                            )}
                          </Box>
                          {/* Progress bar */}
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <LinearProgress
                              variant="determinate"
                              value={pct}
                              sx={{
                                flex: 1, height: 6, borderRadius: 3,
                                bgcolor: alpha(theme.palette.primary.main, 0.08),
                                '& .MuiLinearProgress-bar': {
                                  borderRadius: 3,
                                  background: isMedal
                                    ? `linear-gradient(90deg, ${theme.palette.primary.main}, ${theme.palette.primary.light})`
                                    : theme.palette.grey[300],
                                },
                              }}
                            />
                            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, minWidth: 32, textAlign: 'right' }}>
                              {label.noteCount}
                            </Typography>
                          </Box>
                        </Box>

                        {/* Note Count Chip */}
                        <Chip
                          label={`${label.noteCount} 篇`}
                          size="small"
                          variant={isMedal ? 'filled' : 'outlined'}
                          color={isMedal ? 'primary' : 'default'}
                          sx={{ fontWeight: 600, minWidth: 58 }}
                        />
                      </Box>
                    );
                  })}
                </Stack>
              ) : (
                <Box sx={{ textAlign: 'center', py: 5 }}>
                  <BarChartIcon sx={{ fontSize: 48, color: 'grey.300', mb: 1 }} />
                  <Typography color="text.secondary">暂无排名数据</Typography>
                </Box>
              )}
            </Box>
          </Paper>
        </Grid>

        {/* ════════════ RIGHT COLUMN ════════════ */}
        <Grid size={{ xs: 12, md: 5 }}>
          <Stack spacing={3}>
            {/* ── Distribution Section ── */}
            <Paper
              elevation={0}
              variant="outlined"
              sx={{
                borderRadius: 3,
                overflow: 'hidden',
                animation: `${fadeInUp} 0.5s ease-out 0.45s both`,
              }}
            >
              <Box sx={{
                background: `linear-gradient(135deg, ${alpha(theme.palette.warning.main, 0.08)}, ${alpha(theme.palette.warning.light, 0.04)})`,
                px: 3, py: 2,
                display: 'flex', alignItems: 'center', gap: 1.25,
                borderBottom: '1px solid', borderColor: 'divider',
              }}>
                <Avatar sx={{ width: 36, height: 36, bgcolor: 'warning.main', borderRadius: 2 }}>
                  <PieChartIcon sx={{ fontSize: 20 }} />
                </Avatar>
                <Box>
                  <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1.3 }}>标签分类分布</Typography>
                  <Typography variant="caption" color="text.secondary">按重要性分类统计</Typography>
                </Box>
              </Box>

              <Box sx={{ p: 3 }}>
                {/* Donut Visual */}
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', mb: 3 }}>
                  <Box sx={{ position: 'relative', width: 140, height: 140 }}>
                    <svg viewBox="0 0 36 36" style={{ width: '100%', height: '100%', transform: 'rotate(-90deg)' }}>
                      {/* Normal (background ring) */}
                      <circle
                        cx="18" cy="18" r="15.9"
                        fill="none"
                        stroke={alpha(theme.palette.primary.main, 0.15)}
                        strokeWidth="3.5"
                      />
                      {/* Important (foreground arc) */}
                      <circle
                        cx="18" cy="18" r="15.9"
                        fill="none"
                        stroke={theme.palette.warning.main}
                        strokeWidth="3.5"
                        strokeDasharray={`${impPct} ${100 - impPct}`}
                        strokeLinecap="round"
                        style={{ transition: 'stroke-dasharray 0.8s ease-in-out' }}
                      />
                    </svg>
                    {/* Center text */}
                    <Box sx={{
                      position: 'absolute', inset: 0,
                      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                    }}>
                      <Typography variant="h5" sx={{ fontWeight: 800, lineHeight: 1 }}>{totalDist}</Typography>
                      <Typography variant="caption" color="text.secondary">总数</Typography>
                    </Box>
                  </Box>
                </Box>

                {/* Detail rows */}
                <Stack spacing={2}>
                  {[
                    {
                      label: '重要标签', count: data.distribution.important, pct: impPct,
                      icon: <Star sx={{ fontSize: 18 }} />,
                      color: theme.palette.warning.main,
                      gradient: `linear-gradient(90deg, ${theme.palette.warning.main}, ${theme.palette.warning.light})`,
                    },
                    {
                      label: '普通标签', count: data.distribution.normal, pct: norPct,
                      icon: <LabelIcon sx={{ fontSize: 18 }} />,
                      color: theme.palette.primary.main,
                      gradient: `linear-gradient(90deg, ${theme.palette.primary.main}, ${theme.palette.primary.light})`,
                    },
                  ].map((item) => (
                    <Box key={item.label}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.75 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                          <Box sx={{ color: item.color }}>{item.icon}</Box>
                          <Typography variant="body2" sx={{ fontWeight: 600 }}>{item.label}</Typography>
                        </Box>
                        <Typography variant="body2" sx={{ fontWeight: 700 }}>
                          {item.count}
                          <Typography component="span" variant="caption" color="text.secondary" sx={{ ml: 0.5 }}>
                            ({item.pct}%)
                          </Typography>
                        </Typography>
                      </Box>
                      <LinearProgress
                        variant="determinate"
                        value={item.pct}
                        sx={{
                          height: 10, borderRadius: 5,
                          bgcolor: alpha(item.color, 0.1),
                          '& .MuiLinearProgress-bar': {
                            borderRadius: 5,
                            background: item.gradient,
                          },
                        }}
                      />
                    </Box>
                  ))}
                </Stack>
              </Box>
            </Paper>

            {/* ── Recent Labels Section ── */}
            <Paper
              elevation={0}
              variant="outlined"
              sx={{
                borderRadius: 3,
                overflow: 'hidden',
                animation: `${fadeInUp} 0.5s ease-out 0.55s both`,
              }}
            >
              <Box sx={{
                background: `linear-gradient(135deg, ${alpha(theme.palette.success.main, 0.08)}, ${alpha(theme.palette.success.light, 0.04)})`,
                px: 3, py: 2,
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                borderBottom: '1px solid', borderColor: 'divider',
              }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                  <Avatar sx={{ width: 36, height: 36, bgcolor: 'success.main', borderRadius: 2 }}>
                    <Timeline sx={{ fontSize: 20 }} />
                  </Avatar>
                  <Box>
                    <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1.3 }}>最近创建的标签</Typography>
                    <Typography variant="caption" color="text.secondary">最近添加的标签</Typography>
                  </Box>
                </Box>
                <Chip label={`${data.recentLabels.length} 个`} size="small" variant="outlined" color="success" />
              </Box>

              <Box sx={{ p: 2.5 }}>
                {data.recentLabels.length > 0 ? (
                  <Stack spacing={1}>
                    {data.recentLabels.map((label, i) => (
                      <Box
                        key={label.id}
                        sx={{
                          display: 'flex', alignItems: 'center', gap: 1.5, p: 1.5,
                          borderRadius: 2, border: '1px solid', borderColor: 'divider',
                          transition: 'all 0.2s ease',
                          animation: `${scaleIn} 0.3s ease-out ${i * 0.06}s both`,
                          '&:hover': {
                            borderColor: 'primary.light',
                            bgcolor: alpha(theme.palette.primary.main, 0.02),
                            boxShadow: `0 2px 12px ${alpha(theme.palette.primary.main, 0.08)}`,
                          },
                        }}
                      >
                        <Avatar sx={{
                          width: 36, height: 36, borderRadius: 2,
                          bgcolor: alpha(theme.palette.primary.main, 0.1),
                          color: 'primary.main',
                        }}>
                          <LocalOffer sx={{ fontSize: 18 }} />
                        </Avatar>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>{label.name}</Typography>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mt: 0.25 }}>
                            <CalendarToday sx={{ fontSize: 12, color: 'text.disabled' }} />
                            <Typography variant="caption" color="text.secondary">
                              {label.createdAt ? new Date(label.createdAt).toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' }) : '-'}
                            </Typography>
                          </Box>
                        </Box>
                        {label.isImportant && (
                          <Tooltip title="重要标签">
                            <Star sx={{ fontSize: 18, color: 'warning.main' }} />
                          </Tooltip>
                        )}
                        <Chip
                          label={label.noteCount ?? 0}
                          size="small"
                          variant="outlined"
                          color={(label.noteCount ?? 0) > 0 ? 'primary' : 'default'}
                          sx={{ fontWeight: 600, minWidth: 36 }}
                        />
                      </Box>
                    ))}
                  </Stack>
                ) : (
                  <Box sx={{ textAlign: 'center', py: 4 }}>
                    <AutoAwesome sx={{ fontSize: 48, color: 'grey.300', mb: 1 }} />
                    <Typography color="text.secondary">暂无最近标签</Typography>
                  </Box>
                )}
              </Box>
            </Paper>
          </Stack>
        </Grid>
      </Grid>
    </Box>
  );
}
