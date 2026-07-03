import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Alert,
  Snackbar,
  IconButton,
  Divider,
  InputAdornment,
  Avatar,
  Box,
  Tooltip,
  CircularProgress,
} from "@mui/material";
import React, { useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useUpdateProfileMutation } from "api/usersApi";
import { useUploadAvatarMutation } from "api/authApi";
import { AppDispatch, RootState } from "redux/store";
import { updateAuthUserData } from "../../redux/auth/authSlice";
import { extractErrorMessage } from "utility/reduxutils/errorUtils";
import CloseIcon from "@mui/icons-material/Close";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import EmailOutlinedIcon from "@mui/icons-material/EmailOutlined";
import BadgeOutlinedIcon from "@mui/icons-material/BadgeOutlined";
import PhotoCameraIcon from "@mui/icons-material/PhotoCamera";
import { getAvatarUrl } from "api/serviceUtils";

interface UserProfileDialogProps {
  open: boolean;
  onClose: () => void;
}

// 统一弹窗样式常量
const DIALOG_PAPER_PROPS = {
  sx: {
    borderRadius: 3,
    boxShadow: "0 24px 80px rgba(0,0,0,0.12), 0 0 1px rgba(0,0,0,0.08)",
    overflow: "hidden",
  },
};

const FIELD_SX = {
  "& .MuiOutlinedInput-root": {
    borderRadius: 2,
    transition: "all 0.2s ease",
    "&:hover .MuiOutlinedInput-notchedOutline": {
      borderColor: "#2F80ED",
    },
    "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
      borderColor: "#2F80ED",
      borderWidth: 2,
    },
    "&.Mui-disabled": {
      backgroundColor: (theme: { palette: { mode: string } }) =>
        theme.palette.mode === "dark" ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.03)",
    },
  },
  "& .MuiInputLabel-root.Mui-focused": {
    color: "#2F80ED",
  },
};

// 获取头像首字母
const getInitials = (name: string) => {
  if (!name) return "?";
  return name.charAt(0).toUpperCase();
};

const UserProfileDialog = ({ open, onClose }: UserProfileDialogProps) => {
  const authUserData = useSelector((state: RootState) => state.auth.authUserData);
  const dispatch = useDispatch<AppDispatch>();
  const [fullName, setFullName] = useState(authUserData.fullName || "");
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [updateProfile, { isLoading }] = useUpdateProfileMutation();
  const [uploadAvatar, { isLoading: avatarUploading }] = useUploadAvatarMutation();
  const fileInputRef = useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (open) {
      setFullName(authUserData.fullName || "");
      setError("");
    }
  }, [open, authUserData.fullName]);

  const handleSubmit = async () => {
    if (!fullName.trim()) {
      setError("姓名不能为空");
      return;
    }
    if (fullName.trim().length < 2 || fullName.trim().length > 50) {
      setError("姓名长度必须在2-50个字符之间");
      return;
    }
    try {
      setError("");
      const result = await updateProfile({ fullName: fullName.trim() }).unwrap();
      dispatch(updateAuthUserData(result));
      setSuccessMsg("个人信息修改成功");
      onClose();
    } catch (err: unknown) {
      setError(extractErrorMessage(err) || "修改失败，请重试");
    }
  };

  const handleAvatarClick = () => {
    fileInputRef.current?.click();
  };

  const handleAvatarChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // 校验文件类型
    if (!file.type.startsWith("image/")) {
      setError("请选择图片文件");
      return;
    }
    // 校验文件大小（最大 10MB，与后端一致）
    if (file.size > 10 * 1024 * 1024) {
      setError("图片大小不能超过 10MB");
      return;
    }

    try {
      setError("");
      const result = await uploadAvatar(file).unwrap();
      dispatch(updateAuthUserData(result));
      setSuccessMsg("头像上传成功");
    } catch (err: unknown) {
      setError(extractErrorMessage(err) || "头像上传失败，请重试");
    } finally {
      // 重置 input，允许重复选择同一文件
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      handleSubmit();
    }
  };

  return (
    <>
      <Dialog
        open={open}
        onClose={onClose}
        maxWidth="xs"
        fullWidth
        PaperProps={DIALOG_PAPER_PROPS}
      >
        <DialogTitle
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 1.5,
            pb: 1.5,
            pt: 2.5,
            px: 3,
          }}
        >
          <PersonOutlineIcon sx={{ color: "#2F80ED", fontSize: 22 }} />
          <span style={{ fontWeight: 600, fontSize: 17 }}>修改个人信息</span>
          <IconButton
            onClick={onClose}
            sx={{
              ml: "auto",
              mr: -1,
              mt: -0.5,
              color: "text.secondary",
              "&:hover": { backgroundColor: "rgba(0,0,0,0.06)" },
            }}
            size="small"
          >
            <CloseIcon fontSize="small" />
          </IconButton>
        </DialogTitle>
        <Divider />
        <DialogContent sx={{ px: 3, py: 3 }}>
          {error && (
            <Alert
              severity="error"
              sx={{
                mb: 2.5,
                borderRadius: 2,
                fontSize: 14,
              }}
            >
              {error}
            </Alert>
          )}

          {/* 头像区域 */}
          <Box
            sx={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              mb: 2.5,
            }}
          >
            <Box sx={{ position: "relative" }}>
              <Avatar
                src={getAvatarUrl(authUserData?.profilePicture)}
                sx={{
                  width: 80,
                  height: 80,
                  bgcolor: "#2F80ED",
                  fontSize: "2rem",
                  fontWeight: 600,
                }}
              >
                {getInitials(authUserData?.fullName || "")}
              </Avatar>
              <Tooltip title="更换头像">
                <IconButton
                  onClick={handleAvatarClick}
                  disabled={avatarUploading}
                  size="small"
                  sx={{
                    position: "absolute",
                    bottom: 2,
                    right: 2,
                    bgcolor: "background.paper",
                    border: "1px solid rgba(0,0,0,0.12)",
                    "&:hover": { bgcolor: "rgba(0,0,0,0.04)" },
                  }}
                >
                  {avatarUploading ? (
                    <CircularProgress size={16} />
                  ) : (
                    <PhotoCameraIcon fontSize="small" />
                  )}
                </IconButton>
              </Tooltip>
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleAvatarChange}
                accept="image/*"
                style={{ display: "none" }}
              />
            </Box>
          </Box>

          <TextField
            autoFocus
            margin="none"
            label="姓名"
            fullWidth
            variant="outlined"
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              if (error) setError("");
            }}
            onKeyDown={handleKeyDown}
            disabled={isLoading}
            sx={{ ...FIELD_SX, mb: 2.5 }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <BadgeOutlinedIcon sx={{ color: "text.secondary", fontSize: 20 }} />
                </InputAdornment>
              ),
            }}
          />
          <TextField
            margin="none"
            label="邮箱"
            fullWidth
            variant="outlined"
            value={authUserData.email || ""}
            disabled
            sx={FIELD_SX}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <EmailOutlinedIcon sx={{ color: "text.secondary", fontSize: 20 }} />
                </InputAdornment>
              ),
            }}
          />
        </DialogContent>
        <Divider />
        <DialogActions sx={{ px: 3, py: 2, gap: 1 }}>
          <Button
            onClick={onClose}
            disabled={isLoading}
            sx={{
              textTransform: "none",
              borderRadius: 2,
              px: 2.5,
              color: "text.secondary",
              "&:hover": { backgroundColor: "rgba(0,0,0,0.06)" },
            }}
          >
            取消
          </Button>
          <Button
            onClick={handleSubmit}
            variant="contained"
            disabled={isLoading}
            sx={{
              textTransform: "none",
              borderRadius: 2,
              px: 3,
              fontWeight: 500,
              backgroundColor: "#2F80ED",
              boxShadow: "0 2px 8px rgba(47,128,237,0.3)",
              "&:hover": {
                backgroundColor: "#1A6DD4",
                boxShadow: "0 4px 12px rgba(47,128,237,0.4)",
              },
              "&:active": {
                transform: "scale(0.98)",
              },
              transition: "all 0.15s ease",
            }}
          >
            {isLoading ? "保存中..." : "保存"}
          </Button>
        </DialogActions>
      </Dialog>
      <Snackbar
        open={!!successMsg}
        autoHideDuration={3000}
        onClose={() => setSuccessMsg("")}
        anchorOrigin={{ vertical: "top", horizontal: "center" }}
      >
        <Alert
          onClose={() => setSuccessMsg("")}
          severity="success"
          variant="filled"
          sx={{ borderRadius: 2 }}
        >
          {successMsg}
        </Alert>
      </Snackbar>
    </>
  );
};

export default UserProfileDialog;
