import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import LogoutOutlinedIcon from "@mui/icons-material/LogoutOutlined";
import { Alert, Avatar, IconButton, Menu, Snackbar, Divider, ListItemIcon, ListItemText, MenuItem } from "@mui/material";
import { AuthStoreType } from "authtypes";
import React, { useCallback, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { AppDispatch, RootState } from "redux/store";
import { UserDetailsType } from "userstypes";
import { notesApi, useLazyGetAllNotesQuery } from "../../api/notesApi";
import { useLogoutUserMutation } from "api/authApi";
import { setAuthUserData } from "../../redux/auth/authSlice";
import GradientCircularProgress from "./GradientCircularProgress";
import GradientCircularRefresh from "./GradientCircularRefresh";
import NotificationBell from "./NotificationBell";
import UserProfileDialog from "./UserProfileDialog";
import ChangePasswordDialog from "./ChangePasswordDialog";
import ViewSwitcher from "./ViewSwitcher";
import { getAvatarUrl } from "api/serviceUtils";

type SnackStatus = "idle" | "refreshing" | "success";

const ViewSettingsAvatar = () => {
  const isUpdating = useSelector((state: RootState) => state.menus.isUpdating);
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const authUserData = useSelector(
    (state: RootState) => state.auth.authUserData
  );
  const [snackStatus, setSnackStatus] = useState<SnackStatus>("idle");
  const [triggerRefresh, { isLoading, isSuccess }] = useLazyGetAllNotesQuery();
  const [logoutUser] = useLogoutUserMutation();

  // 下拉菜单状态
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const menuOpen = Boolean(anchorEl);

  // 对话框状态
  const [profileDialogOpen, setProfileDialogOpen] = useState(false);
  const [passwordDialogOpen, setPasswordDialogOpen] = useState(false);

  const navigateToLogin = useCallback(() => {
    navigate("/login");
  }, [navigate]);

  const handleLogout = (
    event: React.MouseEvent<HTMLButtonElement | HTMLLIElement, MouseEvent>
  ) => {
    event.preventDefault();
    setAnchorEl(null);
    logoutUser()
      .unwrap()
      .then(() => {
        dispatch(notesApi.util.resetApiState());
        const authState: AuthStoreType = {
          authLoading: false,
          authError: null,
          authUserData: {} as UserDetailsType,
          loginSuccess: false,
          logoutSuccess: true,
        };
        dispatch(setAuthUserData(authState));
        navigateToLogin();
      })
      .catch((error) => {
        const authState: AuthStoreType = {
          authLoading: false,
          authError: error,
          authUserData: authUserData,
          loginSuccess: true,
          logoutSuccess: false,
        };
        dispatch(setAuthUserData(authState));
      });
  };

  const handleRefresh = useCallback(() => {
    setSnackStatus("refreshing");
    triggerRefresh(undefined);
  }, [triggerRefresh]);

  useEffect(() => {
    if (snackStatus === "refreshing" && !isLoading && isSuccess) {
      setSnackStatus("success");
      const timer = setTimeout(() => setSnackStatus("idle"), 2000);
      return () => clearTimeout(timer);
    }
  }, [snackStatus, isLoading, isSuccess]);

  const handleSnackClose = useCallback(() => {
    setSnackStatus("idle");
  }, []);

  // 视图切换现在由ViewSwitcher组件处理

  const handleAvatarClick = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleEditProfile = () => {
    setAnchorEl(null);
    setProfileDialogOpen(true);
  };

  const handleChangePassword = () => {
    setAnchorEl(null);
    setPasswordDialogOpen(true);
  };

  // 获取用户名首字母作为头像
  const getInitials = (name: string | null | undefined) => {
    if (!name) return "?";
    return name.charAt(0).toUpperCase();
  };

  // 未登录或用户数据未加载时显示占位
  if (!authUserData?.fullName) {
    return (
      <div
        className="col-sm-4 d-flex justify-content-end align-items-center"
        style={{ gap: "4px" }}
      >
        <IconButton size="small" disabled>
          <GradientCircularRefresh />
        </IconButton>
        <Avatar
          sx={{
            width: 36,
            height: 36,
            bgcolor: "#9B9B9B",
            fontSize: "0.875rem",
            fontWeight: 600,
          }}
        >
          ?
        </Avatar>
      </div>
    );
  }

  return (
    <>
      <div
        className="col-sm-4 d-flex justify-content-end align-items-center"
        style={{ gap: "4px" }}
      >
        {isUpdating ? (
          <div style={{ padding: "4px 16px" }}>
            <GradientCircularProgress />
          </div>
        ) : (
          <IconButton onClick={handleRefresh} size="small">
            <GradientCircularRefresh />
          </IconButton>
        )}
        <NotificationBell />
        <ViewSwitcher />

        {/* 用户头像按钮 */}
        <IconButton
          onClick={handleAvatarClick}
          size="small"
          sx={{
            ml: 0.5,
            width: 36,
            height: 36,
            padding: 0,
            borderRadius: "50%",
            overflow: "hidden",
            backgroundColor: "#2F80ED",
            color: "#fff",
            fontSize: "0.875rem",
            fontWeight: 600,
            "&:hover": {
              backgroundColor: "#1A6DD4",
            },
          }}
        >
          <Avatar
            src={getAvatarUrl(authUserData?.profilePicture)}
            sx={{
              width: 36,
              height: 36,
              bgcolor: "#2F80ED",
              fontSize: "0.875rem",
              fontWeight: 600,
            }}
          >
            {getInitials(authUserData?.fullName)}
          </Avatar>
        </IconButton>

        {/* 下拉菜单 */}
        <Menu
          anchorEl={anchorEl}
          open={menuOpen}
          onClose={handleMenuClose}
          slotProps={{
            paper: {
              sx: {
                mt: 1,
                minWidth: 220,
                borderRadius: "12px",
                boxShadow: "0 8px 24px rgba(0,0,0,0.12)",
                overflow: "visible",
                zIndex: 1300,
                "&:before": {
                  content: '""',
                  display: "block",
                  position: "absolute",
                  top: 0,
                  right: 14,
                  width: 10,
                  height: 10,
                  bgcolor: "background.paper",
                  transform: "translateY(-50%) rotate(45deg)",
                  zIndex: 0,
                },
              },
            },
          }}
          transformOrigin={{ horizontal: "right", vertical: "top" }}
          anchorOrigin={{ horizontal: "right", vertical: "bottom" }}
        >
          {/* 用户信息区 */}
          <div style={{ padding: "12px 16px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <Avatar
                src={getAvatarUrl(authUserData?.profilePicture)}
                sx={{
                  width: 40,
                  height: 40,
                  bgcolor: "#2F80ED",
                  color: "#fff",
                  fontSize: "1rem",
                  fontWeight: 600,
                }}
              >
                {getInitials(authUserData?.fullName)}
              </Avatar>
              <div style={{ overflow: "hidden" }}>
                <div
                  style={{
                    fontWeight: 600,
                    fontSize: "0.875rem",
                    color: "#37352F",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {authUserData?.fullName}
                </div>
                <div
                  style={{
                    fontSize: "0.75rem",
                    color: "#9B9B9B",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {authUserData?.email}
                </div>
              </div>
            </div>
          </div>

          <Divider />

          <MenuItem onClick={handleEditProfile} sx={{ py: 1.2, px: 2 }}>
            <ListItemIcon sx={{ minWidth: 36 }}>
              <EditOutlinedIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText sx={{ "& .MuiListItemText-primary": { fontSize: "0.875rem" } }}>
              修改信息
            </ListItemText>
          </MenuItem>

          <MenuItem onClick={handleChangePassword} sx={{ py: 1.2, px: 2 }}>
            <ListItemIcon sx={{ minWidth: 36 }}>
              <LockOutlinedIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText sx={{ "& .MuiListItemText-primary": { fontSize: "0.875rem" } }}>
              修改密码
            </ListItemText>
          </MenuItem>

          <Divider />

          <MenuItem onClick={handleLogout} sx={{ py: 1.2, px: 2 }}>
            <ListItemIcon sx={{ minWidth: 36 }}>
              <LogoutOutlinedIcon fontSize="small" sx={{ color: "#FF3B30" }} />
            </ListItemIcon>
            <ListItemText
              sx={{ "& .MuiListItemText-primary": { fontSize: "0.875rem", color: "#FF3B30" } }}
            >
              退出登录
            </ListItemText>
          </MenuItem>
        </Menu>
      </div>

      {/* 对话框 */}
      <UserProfileDialog
        open={profileDialogOpen}
        onClose={() => setProfileDialogOpen(false)}
      />
      <ChangePasswordDialog
        open={passwordDialogOpen}
        onClose={() => setPasswordDialogOpen(false)}
        userEmail={authUserData?.email}
      />

      {snackStatus === "refreshing" && (
        <Snackbar
          open
          anchorOrigin={{ vertical: "top", horizontal: "center" }}
        >
          <Alert severity="info" variant="filled" sx={{ width: "100%" }}>
            正在刷新...
          </Alert>
        </Snackbar>
      )}
      {snackStatus === "success" && (
        <Snackbar
          open
          autoHideDuration={2000}
          onClose={handleSnackClose}
          anchorOrigin={{ vertical: "top", horizontal: "center" }}
        >
          <Alert
            onClose={handleSnackClose}
            severity="success"
            variant="filled"
            sx={{ width: "100%" }}
          >
            刷新成功
          </Alert>
        </Snackbar>
      )}

    </>
  );
};

export default ViewSettingsAvatar;
