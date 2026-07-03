import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
  AppBar, Toolbar, Typography, IconButton, Avatar, Box,
  Drawer, List, ListItem, ListItemIcon, ListItemText,
  ListItemButton, Divider, Menu, MenuItem, Tooltip,
  Chip, alpha, styled, useTheme, Badge, useMediaQuery,
  Popover, List as MuiList, ListItem as MuiListItem, ListItemText as MuiListItemText,
  Button, Snackbar, Alert, Breadcrumbs, Link,
} from '@mui/material';
import {
  Dashboard as DashboardIcon,
  People as PeopleIcon,
  Note as NoteIcon,
  Label as LabelIcon,
  History as HistoryIcon,
  Settings as SettingsIcon,
  Menu as MenuIcon,
  Logout as LogoutIcon,
  Notifications as NotificationsIcon,
  AdminPanelSettings as AdminPanelSettingsIcon,
  Person as PersonIcon,
  ChevronLeft as ChevronLeftIcon,
  PersonAdd as PersonAddIcon,
  Search as SearchIcon,
  NavigateNext as NavigateNextIcon,
  DarkMode as DarkModeIcon,
  LightMode as LightModeIcon,
  BrightnessAuto as BrightnessAutoIcon,
  Keyboard as KeyboardIcon,
  SmartToy as SmartToyIcon,
  Analytics as AnalyticsIcon,
  Shield as ShieldIcon,
  AutoGraph as AutoGraphIcon,
  Description as DescriptionIcon,
} from '@mui/icons-material';
import { useSelector, useDispatch } from 'react-redux';
import type { RootState } from '../redux/store';
import { logout } from '../redux/authSlice';
import { logout as logoutApi } from '../api/authApi';
import { getNotificationCount, type NotificationCount } from '../api/notificationsApi';
import GlobalSearch from './GlobalSearch';
import ShortcutHelpDialog from './ShortcutHelpDialog';
import { useKeyboardShortcuts, useShortcutHelp, type ShortcutConfig, type ShortcutGroup } from '../hooks/useKeyboardShortcuts';
import { dismissSnackbar } from '../redux/uiSlice';

const DRAWER_WIDTH = 260;
const COLLAPSED_DRAWER_WIDTH = 72;

import { ROLE_LABEL_MAP, ROLE_COLOR_MAP } from '../utils/constants';
import { useI18n } from '../contexts/I18nContext';
import { useTheme as useThemeContext } from '../contexts/ThemeContext';
import { getAvatarUrl } from '../utils/avatarUtils';

const SidebarHeader = styled(Box, {
  shouldForwardProp: (prop) => prop !== 'collapsed',
})<{ collapsed?: boolean }>(({ theme, collapsed }) => ({
  display: 'flex',
  alignItems: 'center',
  gap: theme.spacing(1.5),
  padding: collapsed ? theme.spacing(2, 1.5) : theme.spacing(2, 2.5),
  minHeight: 64,
  borderBottom: `1px solid ${theme.palette.divider}`,
  justifyContent: collapsed ? 'center' : 'flex-start',
}));

const NavItemButton = styled(ListItemButton, {
  shouldForwardProp: (prop) => prop !== 'active' && prop !== 'collapsed',
})<{ active?: boolean; collapsed?: boolean }>(({ theme, active, collapsed }) => ({
  margin: theme.spacing(0.3, 1),
  borderRadius: theme.shape.borderRadius,
  paddingLeft: collapsed ? theme.spacing(1.5) : theme.spacing(2),
  paddingRight: collapsed ? theme.spacing(1.5) : theme.spacing(2),
  transition: theme.transitions.create(['background-color', 'color', 'border-color'], {
    duration: theme.transitions.duration.shorter,
  }),
  borderLeft: '3px solid transparent',
  justifyContent: collapsed ? 'center' : 'flex-start',
  ...(active && {
    backgroundColor: alpha(theme.palette.primary.main, 0.08),
    borderLeftColor: theme.palette.primary.main,
    color: theme.palette.primary.main,
    '& .MuiListItemIcon-root': {
      color: theme.palette.primary.main,
    },
    '&:hover': {
      backgroundColor: alpha(theme.palette.primary.main, 0.12),
    },
  }),
  ...(!active && {
    '&:hover': {
      backgroundColor: alpha(theme.palette.text.primary, 0.04),
    },
  }),
}));

const GroupHeader = styled('div')(({ theme }) => ({
  fontWeight: 600,
  fontSize: 11,
  textTransform: 'uppercase',
  letterSpacing: 0.5,
  color: theme.palette.text.secondary,
  marginTop: theme.spacing(2),
  marginBottom: theme.spacing(0.5),
  paddingLeft: theme.spacing(3),
  paddingRight: theme.spacing(2),
  lineHeight: 1,
}));

const MainContent = styled(Box, {
  shouldForwardProp: (prop) => prop !== 'drawerWidth',
})<{ drawerWidth?: number }>(({ theme, drawerWidth = DRAWER_WIDTH }) => ({
  flexGrow: 1,
  minHeight: '100vh',
  backgroundColor: theme.palette.mode === 'dark' ? '#0f172a' : '#f1f5f9',
  width: `calc(100% - ${drawerWidth}px)`,
  transition: theme.transitions.create(['width', 'margin'], {
    duration: theme.transitions.duration.standard,
  }),
  [theme.breakpoints.down('sm')]: {
    width: '100%',
  },
}));

export default function AdminLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  const theme = useTheme();
  const { isDark, mode, toggleTheme } = useThemeContext();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const isTablet = useMediaQuery(theme.breakpoints.down('md'));
  const { user } = useSelector((state: RootState) => state.auth);
  const snackbarQueue = useSelector((state: RootState) => state.ui.snackbarQueue);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);

  const { t, toggleLocale } = useI18n();

  const roleStr = String(user?.role ?? '');
  const isSuperAdmin = roleStr === '1';
  const isAdmin = roleStr === '1' || roleStr === '2';

  // 侧边栏菜单分组配置
  const menuGroups = useMemo<{ title: string; items: { text: string; icon: ReactNode; path: string; roles?: readonly string[] }[] }[]>(() => [
    {
      title: t.sidebar.groupOverview,
      items: [
        { text: t.sidebar.dashboard, icon: <DashboardIcon />, path: '/admin/dashboard' },
      ],
    },
    {
      title: t.sidebar.groupContent,
      items: [
        { text: t.sidebar.users, icon: <PeopleIcon />, path: '/admin/users' },
        { text: t.sidebar.notes, icon: <NoteIcon />, path: '/admin/notes' },
        { text: t.sidebar.labels, icon: <LabelIcon />, path: '/admin/labels' },
        { text: t.sidebar.templates, icon: <DescriptionIcon />, path: '/admin/templates' },
      ],
    },
    {
      title: t.sidebar.groupAi,
      items: [
        { text: t.sidebar.aiConfig, icon: <SmartToyIcon />, path: '/admin/ai-config', roles: ['super'] as const },
        { text: t.sidebar.aiUsage, icon: <AutoGraphIcon />, path: '/admin/ai-usage', roles: ['super'] as const },
        { text: t.sidebar.analytics, icon: <AnalyticsIcon />, path: '/admin/analytics', roles: ['super'] as const },
      ],
    },
    {
      title: t.sidebar.groupAudit,
      items: [
        { text: t.sidebar.contentReview, icon: <ShieldIcon />, path: '/admin/content-review', roles: ['super', 'admin'] as const },
        { text: t.sidebar.logs, icon: <HistoryIcon />, path: '/admin/logs', roles: ['super'] as const },
      ],
    },
    {
      title: t.sidebar.groupSystem,
      items: [
        { text: t.sidebar.settings, icon: <SettingsIcon />, path: '/admin/settings', roles: ['super'] as const },
      ],
    },
  ], [t]);

  // 根据用户权限过滤菜单组
  const filteredMenuGroups = useMemo(() => {
    return menuGroups.map(group => ({
      ...group,
      items: group.items.filter(item => {
        if (!item.roles) return true;
        return item.roles.some(role => {
          if (role === 'super') return isSuperAdmin;
          if (role === 'admin') return isAdmin;
          return false;
        });
      }),
    })).filter(group => group.items.length > 0);
  }, [menuGroups, isSuperAdmin, isAdmin]);

  // 扁平化菜单项用于面包屑等
  const menuItems = useMemo(() => {
    return filteredMenuGroups.flatMap(group => group.items);
  }, [filteredMenuGroups]);

  // 通知相关状态
  const [notificationCount, setNotificationCount] = useState<NotificationCount>({ pendingUsers: 0, total: 0 });
  const [notifAnchorEl, setNotifAnchorEl] = useState<null | HTMLElement>(null);
  const notifLoadingRef = useRef(false);

  // 全局搜索状态
  const [searchOpen, setSearchOpen] = useState(false);

  // 轮询通知计数
  const fetchNotificationCount = useCallback(async () => {
    if (notifLoadingRef.current) return;
    notifLoadingRef.current = true;
    try {
      const res = await getNotificationCount();
      setNotificationCount(res.data);
    } catch {
      // 静默失败，不影响用户体验
    } finally {
      notifLoadingRef.current = false;
    }
  }, []);

  useEffect(() => {
    fetchNotificationCount();
    const interval = setInterval(fetchNotificationCount, 30000);
    return () => clearInterval(interval);
  }, [fetchNotificationCount]);

  // 页面获得焦点时刷新通知
  useEffect(() => {
    const handleFocus = () => fetchNotificationCount();
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [fetchNotificationCount]);

  // 快捷键帮助对话框状态
  const { open: helpOpen, toggle: toggleHelp, close: closeHelp } = useShortcutHelp();

  const handleLogout = async () => {
    setAnchorEl(null);
    try {
      await logoutApi();
    } catch {
      // ignore
    }
    dispatch(logout());
    navigate('/admin/login');
  };

  // 快捷键绑定
  const shortcuts: ShortcutConfig[] = useMemo(() => [
    {
      key: 'k',
      ctrl: true,
      action: () => setSearchOpen(true),
      description: t.shortcuts.openSearch,
      category: '通用',
    },
    {
      key: 'b',
      ctrl: true,
      action: () => setDesktopCollapsed(prev => !prev),
      description: '切换侧边栏',
      category: '通用',
    },
    {
      key: 'd',
      ctrl: true,
      shift: true,
      action: () => toggleTheme(),
      description: t.shortcuts.toggleTheme,
      category: '通用',
    },
    {
      key: 'l',
      ctrl: true,
      action: () => toggleLocale(),
      description: t.shortcuts.toggleLanguage,
      category: '通用',
    },
    {
      key: 'q',
      ctrl: true,
      action: () => handleLogout(),
      description: t.shortcuts.logout,
      category: '通用',
    },
    {
      key: 'Escape',
      action: () => {
        if (helpOpen) { closeHelp(); return; }
        if (searchOpen) { setSearchOpen(false); return; }
      },
      description: '关闭对话框/返回',
      category: '通用',
    },
    {
      key: '?',
      action: () => toggleHelp(),
      description: t.shortcuts.openShortcuts,
      category: '通用',
    },
    {
      key: 'F5',
      action: () => {
        // 刷新当前页面数据
        window.location.reload();
      },
      description: '刷新页面',
      category: '通用',
    },
    {
      key: 'F11',
      action: () => {
        // 切换全屏
        if (document.fullscreenElement) {
          document.exitFullscreen();
        } else {
          document.documentElement.requestFullscreen();
        }
      },
      description: '切换全屏',
      category: '通用',
    },
    // 导航快捷键
    { key: '1', alt: true, action: () => navigate('/admin/dashboard'), description: t.shortcuts.goToDashboard, category: '导航' },
    { key: '2', alt: true, action: () => navigate('/admin/users'), description: t.shortcuts.goToUsers, category: '导航' },
    { key: '3', alt: true, action: () => navigate('/admin/notes'), description: t.shortcuts.goToNotes, category: '导航' },
    { key: '4', alt: true, action: () => navigate('/admin/labels'), description: t.shortcuts.goToLabels, category: '导航' },
    { key: '5', alt: true, action: () => navigate('/admin/logs'), description: t.shortcuts.goToLogs, category: '导航' },
    { key: '6', alt: true, action: () => navigate('/admin/settings'), description: t.shortcuts.goToSettings, category: '导航' },
    // 操作快捷键
    {
      key: 's',
      ctrl: true,
      action: () => {
        // 保存当前表单（如果存在）
        const saveButton = document.querySelector('[data-testid="save-button"]') as HTMLButtonElement;
        if (saveButton) {
          saveButton.click();
        }
      },
      description: '保存',
      category: '操作',
    },
    {
      key: 'e',
      ctrl: true,
      action: () => {
        // 导出数据
        const exportButton = document.querySelector('[data-testid="export-button"]') as HTMLButtonElement;
        if (exportButton) {
          exportButton.click();
        }
      },
      description: '导出',
      category: '操作',
    },
    {
      key: 'n',
      ctrl: true,
      action: () => {
        // 新建项目
        const newButton = document.querySelector('[data-testid="new-button"]') as HTMLButtonElement;
        if (newButton) {
          newButton.click();
        }
      },
      description: '新建',
      category: '操作',
    },
    {
      key: 'Delete',
      action: () => {
        // 删除选中项目
        const deleteButton = document.querySelector('[data-testid="delete-button"]') as HTMLButtonElement;
        if (deleteButton) {
          deleteButton.click();
        }
      },
      description: '删除选中项',
      category: '操作',
    },
    {
      key: 'a',
      ctrl: true,
      action: () => {
        // 全选
        const selectAllButton = document.querySelector('[data-testid="select-all-button"]') as HTMLButtonElement;
        if (selectAllButton) {
          selectAllButton.click();
        }
      },
      description: '全选',
      category: '操作',
    },
  ], [t, toggleTheme, toggleLocale, navigate, searchOpen, helpOpen, closeHelp, toggleHelp]);

  // 快捷键触发回调
  const handleShortcutTriggered = useCallback((shortcut: ShortcutConfig) => {
    // 可以在这里添加快捷键触发时的反馈，如显示提示
    console.log('快捷键触发:', shortcut.description);
  }, []);

  useKeyboardShortcuts({ shortcuts, onShortcutTriggered: handleShortcutTriggered });

  // 快捷键帮助对话框数据
  const shortcutGroups: ShortcutGroup[] = useMemo(() => [
    {
      name: t.shortcuts.general,
      shortcuts: [
        { key: 'k', ctrl: true, action: () => {}, description: t.shortcuts.openSearch, category: '通用' },
        { key: 'b', ctrl: true, action: () => {}, description: '切换侧边栏', category: '通用' },
        { key: 'd', ctrl: true, shift: true, action: () => {}, description: t.shortcuts.toggleTheme, category: '通用' },
        { key: 'l', ctrl: true, action: () => {}, description: t.shortcuts.toggleLanguage, category: '通用' },
        { key: 'q', ctrl: true, action: () => {}, description: t.shortcuts.logout, category: '通用' },
        { key: 'Escape', action: () => {}, description: '关闭对话框/返回', category: '通用' },
        { key: '?', action: () => {}, description: t.shortcuts.openShortcuts, category: '通用' },
        { key: 'F5', action: () => {}, description: '刷新页面', category: '通用' },
        { key: 'F11', action: () => {}, description: '切换全屏', category: '通用' },
      ],
    },
    {
      name: t.shortcuts.navigation,
      shortcuts: [
        { key: '1', alt: true, action: () => {}, description: t.shortcuts.goToDashboard, category: '导航' },
        { key: '2', alt: true, action: () => {}, description: t.shortcuts.goToUsers, category: '导航' },
        { key: '3', alt: true, action: () => {}, description: t.shortcuts.goToNotes, category: '导航' },
        { key: '4', alt: true, action: () => {}, description: t.shortcuts.goToLabels, category: '导航' },
        { key: '5', alt: true, action: () => {}, description: t.shortcuts.goToLogs, category: '导航' },
        { key: '6', alt: true, action: () => {}, description: t.shortcuts.goToSettings, category: '导航' },
      ],
    },
    {
      name: '操作',
      shortcuts: [
        { key: 's', ctrl: true, action: () => {}, description: '保存', category: '操作' },
        { key: 'e', ctrl: true, action: () => {}, description: '导出', category: '操作' },
        { key: 'n', ctrl: true, action: () => {}, description: '新建', category: '操作' },
        { key: 'Delete', action: () => {}, description: '删除选中项', category: '操作' },
        { key: 'a', ctrl: true, action: () => {}, description: '全选', category: '操作' },
      ],
    },
  ], [t]);

  const currentDrawerWidth = useMemo(() => {
    if (isMobile) return 0;
    if (isTablet || desktopCollapsed) return COLLAPSED_DRAWER_WIDTH;
    return DRAWER_WIDTH;
  }, [isMobile, isTablet, desktopCollapsed]);

  const breadcrumbItems = useMemo(() => {
    const path = location.pathname;
    // 用户详情页：/admin/users/:id
    if (/^\/admin\/users\/[^/]+$/.test(path)) {
      return [
        { label: t.sidebar.users, path: '/admin/users' },
        { label: t.users.viewDetail },
      ];
    }
    // 其他页面直接匹配 menuItems
    const item = menuItems.find((m) => path.startsWith(m.path));
    if (item) {
      return [{ label: item.text, path: item.path }];
    }
    return [{ label: t.dashboard.title }];
  }, [location.pathname, menuItems, t]);


  const handleNavClick = useCallback((path: string) => {
    navigate(path);
    setMobileOpen(false);
  }, [navigate]);

  const handleToggleCollapse = useCallback(() => {
    setDesktopCollapsed(prev => !prev);
  }, []);

  const isCollapsed = isTablet || desktopCollapsed;

  const drawerContent = (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Sidebar branded header */}
      <SidebarHeader collapsed={isCollapsed}>
        <Avatar
          sx={{
            width: 36,
            height: 36,
            bgcolor: theme.palette.primary.main,
            borderRadius: 1.5,
          }}
        >
          <AdminPanelSettingsIcon sx={{ fontSize: 20 }} />
        </Avatar>
        {!isCollapsed && (
          <Box sx={{ overflow: 'hidden' }}>
            <Typography
              variant="subtitle1"
              noWrap
              sx={{ fontWeight: 700, lineHeight: 1.3, letterSpacing: -0.3 }}
            >
              NotePartner
            </Typography>
            <Typography variant="caption" noWrap sx={{ color: 'text.secondary', lineHeight: 1.2 }}>
              {t.dashboard.title}
            </Typography>
          </Box>
        )}
      </SidebarHeader>

      {/* Navigation menu */}
      <List sx={{ flex: 1, pt: 1 }}>
        {filteredMenuGroups.map((group) => (
          <Box key={group.title}>
            {!isCollapsed && (
              <GroupHeader>
                {group.title}
              </GroupHeader>
            )}
            {group.items.map((item) => {
              const isActive = location.pathname === item.path ||
                (item.path !== '/admin/dashboard' && location.pathname.startsWith(item.path));
              return (
                <ListItem key={item.text} disablePadding>
                  <Tooltip
                    title={isCollapsed ? item.text : ''}
                    placement="right"
                    arrow
                  >
                    <NavItemButton
                      active={isActive}
                      collapsed={isCollapsed}
                      onClick={() => handleNavClick(item.path)}
                    >
                      <ListItemIcon sx={{ minWidth: isCollapsed ? 0 : 40, justifyContent: 'center' }}>
                        {item.icon}
                      </ListItemIcon>
                      {!isCollapsed && (
                        <ListItemText
                          primary={item.text}
                          sx={{
                            '& .MuiListItemText-primary': {
                              fontSize: 14,
                              fontWeight: isActive ? 600 : 400,
                            },
                          }}
                        />
                      )}
                    </NavItemButton>
                  </Tooltip>
                </ListItem>
              );
            })}
          </Box>
        ))}
      </List>

      {/* User info at bottom */}
      <Divider />
      <Box sx={{ p: isCollapsed ? 1.5 : 2, display: 'flex', alignItems: 'center', gap: 1.5, justifyContent: isCollapsed ? 'center' : 'flex-start' }}>
        <Tooltip title={isCollapsed ? (user?.fullName || t.auth.username) : ''} placement="right" arrow>
          <Avatar
            src={getAvatarUrl(user?.profilePicture)}
            sx={{
              width: 36,
              height: 36,
              bgcolor: theme.palette.primary.dark,
              fontSize: 14,
              fontWeight: 600,
            }}
          >
            {user?.fullName?.[0] || 'A'}
          </Avatar>
        </Tooltip>
        {!isCollapsed && (
          <Box sx={{ overflow: 'hidden', flex: 1 }}>
            <Typography variant="body2" noWrap sx={{ fontWeight: 600, lineHeight: 1.3 }}>
              {user?.fullName || t.auth.username}
            </Typography>
            <Chip
              label={ROLE_LABEL_MAP[String(user?.role ?? '')] ?? user?.role ?? ''}
              size="small"
              color={ROLE_COLOR_MAP[String(user?.role ?? '')] ?? 'default'}
              sx={{ height: 18, fontSize: 10, mt: 0.25 }}
            />
          </Box>
        )}
        <Tooltip title={`${t.shortcuts.title} (?)`} placement="right" arrow>
          <IconButton
            onClick={toggleHelp}
            size="small"
            sx={{ color: 'text.secondary', '&:hover': { color: 'primary.main' } }}
          >
            <KeyboardIcon fontSize="small" />
          </IconButton>
        </Tooltip>
      </Box>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex' }}>
      {/* Top AppBar */}
      <AppBar
        position="fixed"
        elevation={0}
        sx={{
          zIndex: (t) => t.zIndex.drawer + 1,
          bgcolor: isDark ? 'rgba(30, 41, 59, 0.8)' : 'rgba(255, 255, 255, 0.8)',
          backdropFilter: 'blur(20px)',
          color: 'text.primary',
          borderBottom: `1px solid ${theme.palette.divider}`,
        }}
      >
        <Toolbar sx={{ gap: 1 }}>
          {/* Mobile menu button */}
          <IconButton
            color="inherit"
            edge="start"
            onClick={() => setMobileOpen(!mobileOpen)}
            sx={{ mr: 1, display: { sm: 'none' } }}
          >
            {mobileOpen ? <ChevronLeftIcon /> : <MenuIcon />}
          </IconButton>

          {/* Desktop collapse button */}
          <Tooltip title={desktopCollapsed ? t.common.expand || '展开侧边栏' : t.common.collapse || '收起侧边栏'}>
            <IconButton
              color="inherit"
              edge="start"
              onClick={handleToggleCollapse}
              sx={{
                mr: 1,
                display: { xs: 'none', sm: 'flex' },
                transition: 'transform 0.3s ease',
                transform: desktopCollapsed ? 'rotate(180deg)' : 'rotate(0deg)',
              }}
            >
              <ChevronLeftIcon />
            </IconButton>
          </Tooltip>

          {/* Page title / breadcrumb */}
          <Breadcrumbs
            separator={<NavigateNextIcon fontSize="small" />}
            aria-label="breadcrumb"
            sx={{
              flexGrow: 1,
              '& .MuiBreadcrumbs-separator': { mx: 0.5 },
            }}
          >
            {breadcrumbItems.map((item, index) => {
              const isLast = index === breadcrumbItems.length - 1;
              return isLast ? (
                <Typography
                  key={item.label}
                  noWrap
                  sx={{
                    fontWeight: 600,
                    fontSize: { xs: 14, sm: 18 },
                    color: 'text.primary',
                  }}
                >
                  {item.label}
                </Typography>
              ) : (
                <Link
                  key={item.label}
                  underline="hover"
                  sx={{
                    fontWeight: 500,
                    fontSize: { xs: 13, sm: 16 },
                    color: 'text.primary',
                    cursor: 'pointer',
                    opacity: 0.7,
                    '&:hover': { opacity: 1 },
                  }}
                  onClick={() => item.path && navigate(item.path)}
                >
                  {item.label}
                </Link>
              );
            })}
          </Breadcrumbs>

          {/* Global Search trigger */}
          <Tooltip title={`${t.common.search} (Ctrl+K)`}>
            <IconButton
              color="inherit"
              onClick={() => setSearchOpen(true)}
              sx={{ ml: 1, mr: 0.5 }}
            >
              <SearchIcon />
            </IconButton>
          </Tooltip>

          {/* Theme toggle */}
          <Tooltip title={mode === 'dark' ? (t.common?.lightMode || '浅色模式') : mode === 'light' ? (t.common?.darkMode || '深色模式') : (t.common?.autoMode || '跟随系统')}>
            <IconButton color="inherit" onClick={toggleTheme} sx={{ mr: 0.5 }}>
              {mode === 'dark' ? <LightModeIcon /> : mode === 'light' ? <DarkModeIcon /> : <BrightnessAutoIcon />}
            </IconButton>
          </Tooltip>

          {/* Notification icon with dynamic count */}
          <Tooltip title={t.common.info}>
            <IconButton
              color="inherit"
              sx={{ mr: 0.5 }}
              onClick={(e) => {
                setNotifAnchorEl(e.currentTarget);
                fetchNotificationCount();
              }}
            >
              <Badge badgeContent={notificationCount.total} color="error">
                <NotificationsIcon />
              </Badge>
            </IconButton>
          </Tooltip>

          {/* Notification Popover */}
          <Popover
            open={Boolean(notifAnchorEl)}
            anchorEl={notifAnchorEl}
            onClose={() => setNotifAnchorEl(null)}
            anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            transformOrigin={{ vertical: 'top', horizontal: 'right' }}
            slotProps={{
              paper: {
                sx: {
                  mt: 1,
                  width: 320,
                  borderRadius: 2,
                  boxShadow: theme.shadows[8],
                },
              },
            }}
          >
            <Box sx={{ p: 2, borderBottom: `1px solid ${theme.palette.divider}` }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>{t.common.info}</Typography>
            </Box>
            <MuiList sx={{ py: 0 }}>
              <MuiListItem
                sx={{
                  cursor: notificationCount.pendingUsers > 0 ? 'pointer' : 'default',
                  '&:hover': notificationCount.pendingUsers > 0 ? { bgcolor: 'action.hover' } : {},
                }}
                onClick={() => {
                  if (notificationCount.pendingUsers > 0) {
                    setNotifAnchorEl(null);
                    navigate('/admin/users?status=PENDING');
                  }
                }}
              >
                <ListItemIcon sx={{ minWidth: 36 }}>
                  <PersonAddIcon color={notificationCount.pendingUsers > 0 ? 'warning' : 'disabled'} />
                </ListItemIcon>
                <MuiListItemText
                  primary={
                    <Typography variant="body2" sx={{ fontWeight: notificationCount.pendingUsers > 0 ? 600 : 400 }}>
                      {t.notification.pendingUsers}
                    </Typography>
                  }
                  secondary={
                    notificationCount.pendingUsers > 0
                      ? t.notification.usersWaitingApproval.replace('{count}', String(notificationCount.pendingUsers))
                      : t.notification.noPendingUsers
                  }
                />
                {notificationCount.pendingUsers > 0 && (
                  <Chip label={notificationCount.pendingUsers} size="small" color="warning" sx={{ ml: 1 }} />
                )}
              </MuiListItem>
            </MuiList>
            {notificationCount.total > 0 && (
              <Box sx={{ p: 1, borderTop: `1px solid ${theme.palette.divider}`, textAlign: 'center' }}>
                <Button
                  size="small"
                  onClick={() => {
                    setNotifAnchorEl(null);
                    navigate('/admin/users?status=PENDING');
                  }}
                  sx={{ textTransform: 'none' }}
                >
                  {t.notification.viewAllTodos}
                </Button>
              </Box>
            )}
          </Popover>

          {/* User avatar with dropdown */}
          <Tooltip title={user?.fullName || ''}>
            <IconButton
              onClick={(e) => setAnchorEl(e.currentTarget)}
              sx={{ p: 0.5 }}
            >
              <Avatar
                src={getAvatarUrl(user?.profilePicture)}
                sx={{
                  width: 34,
                  height: 34,
                  bgcolor: theme.palette.primary.main,
                  fontSize: 14,
                  fontWeight: 600,
                  transition: theme.transitions.create('box-shadow'),
                  '&:hover': {
                    boxShadow: `0 0 0 2px ${alpha(theme.palette.primary.main, 0.3)}`,
                  },
                }}
              >
                {user?.fullName?.[0] || 'A'}
              </Avatar>
            </IconButton>
          </Tooltip>

          <Menu
            anchorEl={anchorEl}
            open={Boolean(anchorEl)}
            onClose={() => setAnchorEl(null)}
            slotProps={{
              paper: {
                sx: {
                  mt: 1,
                  minWidth: 200,
                  borderRadius: 2,
                  boxShadow: theme.shadows[4],
                },
              },
            }}
            transformOrigin={{ horizontal: 'right', vertical: 'top' }}
            anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
          >
            <Box sx={{ px: 2, py: 1.5 }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                {user?.fullName || t.common.admin}
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                {user?.email}
              </Typography>
              <Box sx={{ mt: 0.5 }}>
                <Chip
                  label={ROLE_LABEL_MAP[String(user?.role ?? '')] ?? user?.role ?? ''}
                  size="small"
                  color={ROLE_COLOR_MAP[String(user?.role ?? '')] ?? 'default'}
                  sx={{ height: 20, fontSize: 11 }}
                />
              </Box>
            </Box>
            <Divider />
            <MenuItem onClick={() => { setAnchorEl(null); navigate('/admin/profile'); }}>
              <ListItemIcon><PersonIcon fontSize="small" /></ListItemIcon>
              {t.common.personalInfo}
            </MenuItem>
            <MenuItem onClick={handleLogout}>
              <ListItemIcon><LogoutIcon fontSize="small" /></ListItemIcon>
              {t.auth.logout}
            </MenuItem>
          </Menu>
        </Toolbar>
      </AppBar>

      {/* Sidebar drawer */}
      <Box component="nav" sx={{ width: { sm: currentDrawerWidth }, flexShrink: { sm: 0 } }}>
        {/* Mobile drawer */}
        <Drawer
          variant="temporary"
          open={mobileOpen}
          onClose={() => setMobileOpen(false)}
          ModalProps={{ keepMounted: true }}
          sx={{
            display: { xs: 'block', sm: 'none' },
            '& .MuiDrawer-paper': {
              width: DRAWER_WIDTH,
              boxSizing: 'border-box',
              borderRight: `1px solid ${theme.palette.divider}`,
            },
          }}
        >
          {drawerContent}
        </Drawer>
        {/* Desktop drawer */}
        <Drawer
          variant="permanent"
          sx={{
            display: { xs: 'none', sm: 'block' },
            '& .MuiDrawer-paper': {
              width: currentDrawerWidth,
              boxSizing: 'border-box',
              backgroundColor: isDark ? '#1e293b' : '#ffffff',
              borderRight: `1px solid ${theme.palette.divider}`,
              transition: theme.transitions.create(['width'], {
                duration: theme.transitions.duration.standard,
              }),
              overflowX: 'hidden',
            },
          }}
          open
        >
          {drawerContent}
        </Drawer>
      </Box>

      {/* Main content area */}
      <MainContent drawerWidth={currentDrawerWidth}>
        <Toolbar />
        <Box sx={{ p: { xs: 2, sm: 3 } }}>
          <Outlet />
        </Box>
      </MainContent>

      {/* Global Search Dialog */}
      <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} />

      {/* Keyboard Shortcuts Help Dialog */}
      <ShortcutHelpDialog 
        open={helpOpen} 
        onClose={closeHelp} 
        shortcutGroups={shortcutGroups}
        onToggleShortcut={(group, index) => {
          // 这里可以添加快捷键禁用/启用的逻辑
          console.log(`切换快捷键: ${group} - ${index}`);
        }}
        onResetDefaults={() => {
          // 这里可以添加重置默认快捷键的逻辑
          console.log('重置为默认快捷键');
        }}
      />

      {/* Global Snackbar Queue */}
      {snackbarQueue.length > 0 && (
        <Snackbar
          open={true}
          autoHideDuration={3000}
          onClose={() => dispatch(dismissSnackbar(snackbarQueue[0].id))}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        >
          <Alert
            onClose={() => dispatch(dismissSnackbar(snackbarQueue[0].id))}
            severity={snackbarQueue[0].severity}
            variant="filled"
            sx={{ width: '100%', borderRadius: 2 }}
          >
            {snackbarQueue[0].message}
          </Alert>
        </Snackbar>
      )}
    </Box>
  );
}
