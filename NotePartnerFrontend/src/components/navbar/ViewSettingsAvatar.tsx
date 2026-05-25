import DnsOutlinedIcon from "@mui/icons-material/DnsOutlined";
import GridViewOutlinedIcon from "@mui/icons-material/GridViewOutlined";
import { Alert, Button, IconButton, Snackbar } from "@mui/material";
import { AuthStoreType } from "authtypes";
import React, { useCallback, useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { AppDispatch, RootState } from "redux/store";
import { UserDetailsType } from "userstypes";
import { useLazyGetAllNotesQuery } from "../../api/notesApi";
import { logoutUser } from "../../redux/asyncThunks";
import { setAuthUserData } from "../../redux/auth/authSlice";
import { setViewMode } from "../../redux/global/globalSlice";
import GradientCircularProgress from "./GradientCircularProgress";
import GradientCircularRefresh from "./GradientCircularRefresh";

type SnackStatus = "idle" | "refreshing" | "success";

const ViewSettingsAvatar = () => {
  const isUpdating = useSelector((state: RootState) => state.menus.isUpdating);
  const isGridView = useSelector((state: RootState) => state.menus.isGridView);
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const authUserData = useSelector(
    (state: RootState) => state.auth.authUserData
  );
  const [snackStatus, setSnackStatus] = useState<SnackStatus>("idle");
  const [triggerRefresh, { isLoading, isSuccess }] = useLazyGetAllNotesQuery();

  const navigateToLogin = useCallback(() => {
    navigate("/login");
  }, [navigate]);

  const handleLogout = (
    event: React.MouseEvent<HTMLButtonElement, MouseEvent>
  ) => {
    event.preventDefault();
    dispatch(logoutUser())
      .unwrap()
      .then((response) => {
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

  const handleListView = useCallback(() => {
    dispatch(setViewMode(false));
  }, [dispatch]);

  const handleGridView = useCallback(() => {
    dispatch(setViewMode(true));
  }, [dispatch]);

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
        <IconButton
          onClick={handleListView}
          size="small"
          sx={{
            color: !isGridView ? "#FF6FB5" : "inherit",
          }}
        >
          <DnsOutlinedIcon />
        </IconButton>
        <IconButton
          onClick={handleGridView}
          size="small"
          sx={{
            color: isGridView ? "#FF6FB5" : "inherit",
          }}
        >
          <GridViewOutlinedIcon />
        </IconButton>
        <Button
          sx={{
            textTransform: "none",
            color: "#FF6FB5",
            fontSize: "1rem",
            fontWeight: "bold",
            fontFamily: "inherit",
          }}
          onClick={handleLogout}
        >
          退出登录
        </Button>
      </div>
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
