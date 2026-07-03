import React, { Suspense, lazy } from "react";
import { Route, BrowserRouter as Router, Routes } from "react-router-dom";
import { ToastProvider } from "./contexts/ToastContext";
import ErrorBoundary from "./components/ErrorBoundary";
import { GlobalErrorHandler } from "./components/GlobalErrorHandler";
import Login from "./pages/Login";
import Register from "./pages/Register";
import ForgotPassword from "./pages/ForgotPassword";

const MainLayout = lazy(() => import("./pages/MainLayout"));
const NotFound = lazy(() => import("./pages/NotFound"));

const LoadingFallback = () => (
  <div style={{
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    minHeight: "100vh",
  }}>
    <p>加载中...</p>
  </div>
);

function App() {
  return (
    <ErrorBoundary>
      <ToastProvider maxToasts={5} anchorOrigin={{ vertical: 'top', horizontal: 'right' }}>
        <GlobalErrorHandler>
          <Router>
            <Suspense fallback={<LoadingFallback />}>
              <Routes>
                <Route path="/" element={<Login />} />
                <Route path="/login" element={<Login />} />
                <Route path="/signup" element={<Register />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/*" element={<MainLayout />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </Router>
        </GlobalErrorHandler>
      </ToastProvider>
    </ErrorBoundary>
  );
}

export default App;
