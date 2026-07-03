import App from "App";
import ThemeProvider from "contexts/providers/ThemeProvider";
import React from "react";
import ReactDOM from "react-dom/client";
import { Provider } from "react-redux";
import { authApi } from "./api/authApi";
import { notesApi } from "./api/notesApi";
import store from "./redux/store";
import { setAuthUserData } from "./redux/auth/authSlice";
import tokenManager from "./utility/tokenManager";
import { UserDetailsType } from "userstypes";
import reportWebVitals from "./reportWebVitals";
import * as serviceWorkerRegistration from "./serviceWorkerRegistration";
import "./scss/Button.scss";
import "./scss/index.scss";

// 注册 Token 刷新失败处理器：
// - 清理 RTK Query 缓存
// - 清空认证状态（authStorageMiddleware 负责清除 localStorage，MainLayout 检测 logoutSuccess 后 SPA 重定向到登录页）
// 替代原先 tokenManager 中的 window.location.href 整页跳转，避免丢失应用状态。
tokenManager.setRefreshFailureHandler(() => {
  store.dispatch(authApi.util.resetApiState());
  store.dispatch(notesApi.util.resetApiState());
  store.dispatch(
    setAuthUserData({
      authLoading: false,
      authError: null,
      authUserData: {} as UserDetailsType,
      loginSuccess: false,
      logoutSuccess: true,
    })
  );
});

const rootElement = document.getElementById("root") as HTMLElement;
const root = ReactDOM.createRoot(rootElement);
root.render(
  <Provider store={store}>
    <ThemeProvider>
      <App />
    </ThemeProvider>
  </Provider>
);

// 注册 Service Worker 以启用 PWA 离线支持
serviceWorkerRegistration.register();

// If you want to start measuring performance in your app, pass a function
// to log results (for example: reportWebVitals(console.log))
// or send it to an analytics endpoint. Learn more: https://bit.ly/CRA-vitals
reportWebVitals();
