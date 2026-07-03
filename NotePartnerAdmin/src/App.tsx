import React, { useEffect, Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { Provider, useDispatch } from 'react-redux';
import { Box, CircularProgress, Typography } from '@mui/material';
import store from './redux/store';
import ErrorBoundary from './components/ErrorBoundary';
import AdminLayout from './components/AdminLayout';
import Login from './pages/Login';
import { useAdminAuth } from './hooks/useAdminAuth';
import { useCrossTabSession } from './hooks/useCrossTabSession';
import { initAuth, logout } from './redux/authSlice';
import { getProfile } from './api/authApi';
import tokenManager from './utils/tokenManager';
import { setAuthFailureCallback } from './api/adminApi';

const Register = lazy(() => import('./pages/Register'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Users = lazy(() => import('./pages/Users'));
const UserDetail = lazy(() => import('./pages/UserDetail'));
const Notes = lazy(() => import('./pages/Notes'));
const Labels = lazy(() => import('./pages/Labels'));
const Logs = lazy(() => import('./pages/Logs'));
const Settings = lazy(() => import('./pages/Settings'));
const Profile = lazy(() => import('./pages/Profile'));
const AIConfig = lazy(() => import('./pages/AIConfig'));
const AIUsageStats = lazy(() => import('./pages/AIUsageStats'));
const UserAnalytics = lazy(() => import('./pages/UserAnalytics'));
const ContentReview = lazy(() => import('./pages/ContentReview'));
const Templates = lazy(() => import('./pages/Templates'));

const SuspenseFallback = () => (
  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh' }}>
    <CircularProgress />
  </Box>
);

// 启动时会话校验：不直接信任 localStorage，而是向后端验证会话有效性
function useAuthInit() {
  const dispatch = useDispatch();
  const { isInitialized } = useAdminAuth();

  useEffect(() => {
    if (isInitialized) return;

    const storedUser = localStorage.getItem('adminUser');
    if (!storedUser) {
      dispatch(initAuth({ user: null, isAuthenticated: false }));
      return;
    }

    let cancelled = false;
    getProfile()
      .then((res) => {
        if (cancelled) return;
        // adminApi 已解包 R<T>，res.data 即为 object（用户信息）
        // 原始响应保留在 res._rawResponse，包含 expiresIn
        const userData = res.data;
        const role = String(userData.role);
        // 仅管理员可访问后台（role=1 超级管理员，role=2 管理员）
        if (role === '1' || role === '2') {
          dispatch(initAuth({
            user: {
              id: userData.id,
              fullName: userData.fullName,
              email: userData.email,
              role,
              profilePicture: userData.profilePicture,
            },
            isAuthenticated: true,
          }));
          // 恢复自动刷新
          const rawResponse = (res as any)._rawResponse;
          const expiresIn = rawResponse?.expiresIn ?? userData.expiresIn;
          if (expiresIn) {
            tokenManager.startAutoRefresh(expiresIn);
          }
        } else {
          dispatch(initAuth({ user: null, isAuthenticated: false }));
        }
      })
      .catch(() => {
        if (cancelled) return;
        // 会话无效，清除本地状态
        tokenManager.stopAutoRefresh();
        tokenManager.resetRefreshState();
        dispatch(initAuth({ user: null, isAuthenticated: false }));
      });

    return () => { cancelled = true; };
  }, [dispatch, isInitialized]);
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isInitialized } = useAdminAuth();
  // 启动校验未完成时显示加载状态，避免误跳转
  if (!isInitialized) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', gap: 2 }}>
        <CircularProgress />
        <Typography variant="body2" color="text.secondary">正在验证会话...</Typography>
      </Box>
    );
  }
  return isAuthenticated ? <>{children}</> : <Navigate to="/admin/login" replace />;
}

function SuperAdminRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isInitialized, isSuperAdmin } = useAdminAuth();
  if (!isInitialized) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', gap: 2 }}>
        <CircularProgress />
        <Typography variant="body2" color="text.secondary">正在验证权限...</Typography>
      </Box>
    );
  }
  if (!isAuthenticated) return <Navigate to="/admin/login" replace />;
  if (!isSuperAdmin) return <Navigate to="/admin/dashboard" replace />;
  return <>{children}</>;
}

function PublicRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isInitialized } = useAdminAuth();
  if (!isInitialized) {
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', gap: 2 }}>
        <CircularProgress />
        <Typography variant="body2" color="text.secondary">正在验证会话...</Typography>
      </Box>
    );
  }
  return isAuthenticated ? <Navigate to="/admin/dashboard" replace /> : <>{children}</>;
}

function AppRoutes() {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  // 注册认证失败回调：dispatch logout + navigate，确保 Redux 状态清理和跨标签页通知
  // 3.9: 合并回调机制，setAuthFailureCallback 内部已同步到 tokenManager
  useEffect(() => {
    const handleAuthFailure = () => {
      dispatch(logout());
      navigate('/admin/login', { replace: true });
    };
    setAuthFailureCallback(handleAuthFailure);
  }, [dispatch, navigate]);

  // 启动时会话校验
  useAuthInit();

  // 跨标签页会话管理
  useCrossTabSession({
    enabled: true,
    onLogout: () => {
      // 其他标签页登出事件已由 useCrossTabSession 内部处理
    },
    onConflict: () => {
      // 会话冲突由 useCrossTabSession 内部处理
    },
  });

  return (
    <Routes>
      <Route path="/admin/login" element={<PublicRoute><Login /></PublicRoute>} />
      <Route path="/admin/register" element={<PublicRoute><Register /></PublicRoute>} />
      <Route path="/admin/forgot-password" element={<PublicRoute><ForgotPassword /></PublicRoute>} />
      <Route
        path="/admin"
        element={
          <ProtectedRoute>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="users" element={<Users />} />
        <Route path="users/:id" element={<UserDetail />} />
        <Route path="notes" element={<Notes />} />
        <Route path="labels" element={<Labels />} />
        <Route path="logs" element={<SuperAdminRoute><Logs /></SuperAdminRoute>} />
        <Route path="settings" element={<SuperAdminRoute><Settings /></SuperAdminRoute>} />
        <Route path="profile" element={<Profile />} />
        <Route path="ai-config" element={<SuperAdminRoute><AIConfig /></SuperAdminRoute>} />
        <Route path="ai-usage" element={<SuperAdminRoute><AIUsageStats /></SuperAdminRoute>} />
        <Route path="analytics" element={<SuperAdminRoute><UserAnalytics /></SuperAdminRoute>} />
        <Route path="content-review" element={<ProtectedRoute><ContentReview /></ProtectedRoute>} />
        <Route path="templates" element={<Templates />} />
      </Route>
      <Route path="*" element={<Navigate to="/admin/login" replace />} />
    </Routes>
  );
}

function App() {
  return (
    <ErrorBoundary>
      <Provider store={store}>
        <BrowserRouter>
          <Suspense fallback={<SuspenseFallback />}>
            <AppRoutes />
          </Suspense>
        </BrowserRouter>
      </Provider>
    </ErrorBoundary>
  );
}

export default App;
