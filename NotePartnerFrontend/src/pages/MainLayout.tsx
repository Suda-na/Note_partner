import { useLazyCheckAuthorizedUserQuery } from "api/authApi";
import { useLazyGetAllLabelsQuery } from "api/labelsApi";
import { useLazyGetFolderTreeQuery } from "api/foldersApi";
import {
  notesApi,
  useLazyFetchNotesByLabelsQuery,
  useLazyGetAllNotesQuery,
  useUpdateArchiveMutation,
  useUpdateTrashMutation,
} from "api/notesApi";
import { AuthStoreType } from "authtypes";

import NavBar from "components/navbar/NavBar";
import SideBar from "components/sidebar/SideBar";
import { HoveredNoteProvider } from "contexts/HoveredNoteContext";
import { useTheme } from "contexts/hooks/useTheme";
import { useGlobalKeyboardShortcuts } from "hooks/useGlobalKeyboardShortcuts";
import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Navigate, Route, Routes, useNavigate, useLocation } from "react-router-dom";
import { UserDetailsType } from "userstypes";
import { isNotificationEnabled, startNotificationChecker, stopNotificationChecker, checkAndSendNotifications } from "utility/notificationUtils";
import { setAuthUserData } from "../redux/auth/authSlice";
import { setLoaderState, setSideBarCollapse, setViewMode } from "../redux/global/globalSlice";
import { AppDispatch, RootState } from "../redux/store";
import store from "../redux/store";
import Notes from "./Notes";

const Archive = lazy(() => import("./Archive"));
const Trash = lazy(() => import("./Trash"));
const EditLabels = lazy(() => import("./EditLabels"));
const Reminder = lazy(() => import("./Reminder"));
const LabelNotes = lazy(() => import("./LabelNotes"));
const LabelledNotes = lazy(() => import("./LabelledNotes"));
const FolderNotes = lazy(() => import("./FolderNotes"));
const KnowledgeGraphPage = lazy(() => import("./KnowledgeGraphPage"));
const NotFound = lazy(() => import("./NotFound"));

const PageFallback = () => (
  <div style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: "60vh" }}>
    <p>加载中...</p>
  </div>
);

/** 内部组件：使用 hooks（需要在 Router 和 HoveredNoteProvider 内部） */
const MainLayoutInner = () => {
  const isSideBarCollapsed = useSelector(
    (state: RootState) => state.menus.isSideBarCollapsed
  );

  const loginSuccess = useSelector(
    (state: RootState) => state.auth.loginSuccess
  );
  const logoutSuccess = useSelector(
    (state: RootState) => state.auth.logoutSuccess
  );

  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const location = useLocation();
  const { toggleTheme } = useTheme();
  const [updateArchive] = useUpdateArchiveMutation();
  const [updateTrash] = useUpdateTrashMutation();
  const queryOptions = {
    refetchOnReconnect: true,
    refetchOnFocus: false,
  };

  // ─── 全局键盘快捷键 ───
  // 使用 useRef 存储 pathname 避免 shortcutActions 因路径变化而重建
  const pathnameRef = useRef(location.pathname);
  pathnameRef.current = location.pathname;

  const shortcutActions = useMemo(() => ({
    openNewNote: () => {
      // 如果不在笔记页面，先导航到笔记页面
      if (!pathnameRef.current.startsWith('/note')) {
        navigate('/note');
      }
      // 触发"写个笔记..."区域的点击（延迟等待页面切换）
      setTimeout(() => {
        const takeNoteTrigger = document.querySelector('.take-note__trigger') as HTMLElement;
        takeNoteTrigger?.click();
      }, 100);
    },
    focusSearch: () => {
      const searchInput = document.querySelector('.search-bar-input') as HTMLInputElement;
      if (searchInput) {
        searchInput.focus();
        searchInput.select();
      }
    },
    closeDialog: () => {
      // 关闭 MUI Modal：查找当前打开的 Modal 并模拟 Escape 关闭
      const modalBackdrop = document.querySelector('.MuiModal-root') as HTMLElement;
      if (modalBackdrop) {
        // MUI Modal 监听 keydown 事件，需要在 modal 容器上触发
        modalBackdrop.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      }
    },
    editNote: (noteId: number) => {
      // 找到笔记卡片的 card-body 并触发 mousedown 事件以打开编辑弹窗
      // useNoteCard 监听的是 mousedown 事件，不是 click 事件
      const cardBody = document.querySelector(`[data-note-id="${noteId}"] .card-body`) as HTMLElement;
      if (cardBody) {
        cardBody.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }));
      }
    },
    archiveNote: (noteId: number) => {
      updateArchive({ noteId })
        .unwrap()
        .then(() => {
          dispatch(notesApi.util.invalidateTags([{ type: "Notes", id: "LIST" }, { type: "Notes", id: "ARCHIVE_LIST" }]));
        })
        .catch(() => {});
    },
    deleteNote: (noteId: number) => {
      updateTrash({ noteId })
        .unwrap()
        .then(() => {
          dispatch(notesApi.util.invalidateTags([{ type: "Notes", id: "LIST" }, { type: "Notes", id: "TRASH_LIST" }]));
        })
        .catch(() => {});
    },
    toggleSidebar: () => {
      dispatch(setSideBarCollapse());
    },
    toggleDarkMode: () => {
      toggleTheme();
    },
    saveCurrentNote: () => {
      // 查找当前打开的笔记编辑弹窗的保存按钮
      const saveButton = document.querySelector('.MuiModal-root button[type="submit"]') as HTMLButtonElement;
      if (saveButton) {
        saveButton.click();
      } else {
        // 如果没有找到保存按钮，尝试触发表单提交
        const form = document.querySelector('.MuiModal-root form') as HTMLFormElement;
        if (form) {
          form.dispatchEvent(new Event('submit', { cancelable: true }));
        }
      }
    },
    toggleViewMode: () => {
      // 切换网格/列表视图模式
      const currentState = store.getState();
      const currentGridView = currentState.menus.isGridView;
      dispatch(setViewMode(!currentGridView));
    },
  }), [navigate, updateArchive, updateTrash, dispatch, toggleTheme]);

  useGlobalKeyboardShortcuts(shortcutActions);

  const [isValidating, setIsValidating] = useState(false);

  const [
    triggerValidateUser,
  ] = useLazyCheckAuthorizedUserQuery();

  const [triggerFetchNotes, { isLoading: isNotesLoading }] =
    useLazyGetAllNotesQuery(queryOptions);

  const [
    triggerFetchLabels,
    { isLoading: isLabelsLoading },
  ] = useLazyGetAllLabelsQuery(queryOptions);

  const [
    triggerFetchNotesByLabels,
    { isLoading: isNotesByLabelsLoading },
  ] = useLazyFetchNotesByLabelsQuery(queryOptions);

  const [
    triggerFetchFolderTree,
    { isLoading: isFolderTreeLoading },
  ] = useLazyGetFolderTreeQuery(queryOptions);

  // 浏览器通知检查：使用 RTK Query 缓存获取提醒笔记，替代空的 noteSlice
  const notificationTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (loginSuccess && isNotificationEnabled()) {
      notificationTimerRef.current = startNotificationChecker(() => {
        // 从 RTK Query 缓存获取提醒笔记列表
        const reminderState = notesApi.endpoints.getReminderNotes.select()(store.getState());
        return reminderState?.data?.notes ?? [];
      });
    }
    return () => {
      if (notificationTimerRef.current !== null) {
        stopNotificationChecker(notificationTimerRef.current);
        notificationTimerRef.current = null;
      }
    };
  }, [loginSuccess]);

  // 页面可见性检测：隐藏时暂停轮询，可见时立即检查
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible" && loginSuccess && isNotificationEnabled()) {
        // 页面可见时立即检查一次
        const reminderState = notesApi.endpoints.getReminderNotes.select()(store.getState());
        checkAndSendNotifications(reminderState?.data?.notes ?? []);
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [loginSuccess]);

  useEffect(() => {
    dispatch(
      setLoaderState(
        isNotesLoading || isNotesByLabelsLoading || isLabelsLoading || isFolderTreeLoading
      )
    );
  }, [dispatch, isLabelsLoading, isNotesByLabelsLoading, isNotesLoading, isFolderTreeLoading]);

  useEffect(() => {
    if (loginSuccess) {
      triggerFetchNotes().catch(() => {});
      triggerFetchLabels().catch(() => {});
      triggerFetchNotesByLabels().catch(() => {});
      triggerFetchFolderTree().catch(() => {});
    }
  }, [
    dispatch,
    loginSuccess,
    triggerFetchLabels,
    triggerFetchNotes,
    triggerFetchNotesByLabels,
    triggerFetchFolderTree,
  ]);

  useEffect(() => {
    if (!logoutSuccess) {
      setIsValidating(true);
      triggerValidateUser()
        .unwrap()
        .then((res) => {
          const authState: AuthStoreType = {
            authLoading: false,
            authError: null,
            authUserData: res,
            loginSuccess: true,
            logoutSuccess: false,
          };
          dispatch(setAuthUserData(authState));
          setIsValidating(false);
        })
        .catch(() => {
          const authState: AuthStoreType = {
            authLoading: false,
            authError: null,
            authUserData: {} as UserDetailsType,
            loginSuccess: false,
            logoutSuccess: false,
          };
          dispatch(setAuthUserData(authState));
          setIsValidating(false);
        });
    }
  }, [dispatch, logoutSuccess, triggerValidateUser]);

  // 登出后重定向到登录页
  if (logoutSuccess) {
    return <Navigate to="/login" replace />;
  }

  // 验证中，显示加载状态
  if (isValidating) {
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          minHeight: "100vh",
        }}
      >
        <p>加载中...</p>
      </div>
    );
  }

  // 未登录且验证完成，重定向到登录页
  if (!loginSuccess) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div
      className="scroll-overflow custom-scrollbar"
      style={{ minHeight: "100vh" }}
    >
      <NavBar />
      <div className="d-flex" style={{ marginTop: "var(--navbar-height, 65px)" }}>
        <div
          style={{
            width: isSideBarCollapsed ? "56px" : "270px",
            transition: "width 0.3s ease",
          }}
        >
          <SideBar />
        </div>
        <div
          style={{
            width: isSideBarCollapsed ? "100%" : "calc(100% - 310px)",
            marginLeft: isSideBarCollapsed ? "40px" : "20px",
            transition: "width 0.3s ease, margin-left 0.3s ease",
            minHeight: "100vh",
            overflow: "auto",
            paddingBottom: "60px",
          }}
        >
          <Suspense fallback={<PageFallback />}>
            <Routes>
              <Route path="/note" element={<Notes />} />
              <Route path="/reminder" element={<Reminder />} />
              <Route path="/archive" element={<Archive />} />
              <Route path="/trash" element={<Trash />} />
              <Route path="/labellednotes" element={<LabelledNotes />} />
              <Route path="/editlabels" element={<EditLabels />} />
              <Route path={`/label/:labelId`} element={<LabelNotes />} />
              <Route path="/folder/:folderId" element={<FolderNotes />} />
              <Route path="/knowledge-graph" element={<KnowledgeGraphPage />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </div>
      </div>


    </div>
  );
};

/** 外层组件：提供 HoveredNoteProvider 上下文 */
const MainLayout = () => {
  return (
    <HoveredNoteProvider>
      <MainLayoutInner />
    </HoveredNoteProvider>
  );
};

export default MainLayout;
