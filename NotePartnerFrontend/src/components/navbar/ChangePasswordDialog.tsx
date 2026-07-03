import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Alert,
  Snackbar,
  Box,
  IconButton,
  Divider,
  InputAdornment,
} from "@mui/material";
import React, { useState, useEffect } from "react";
import { useChangePasswordMutation } from "api/usersApi";
import { useSendPasswordCodeMutation } from "api/authApi";
import { PWD_WARN } from "utility/miscsUtils";
import { validatePassword, validateVerificationCode } from "utility/validationutils/authValidationUtils";
import { extractErrorMessage } from "utility/reduxutils/errorUtils";
import CloseIcon from "@mui/icons-material/Close";
import LockOutlinedIcon from "@mui/icons-material/LockOutlined";
import VpnKeyOutlinedIcon from "@mui/icons-material/VpnKeyOutlined";
import PasswordIcon from "@mui/icons-material/Password";
import EnhancedEncryptionOutlinedIcon from "@mui/icons-material/EnhancedEncryptionOutlined";
import MailOutlinedIcon from "@mui/icons-material/MailOutlined";

interface ChangePasswordDialogProps {
  open: boolean;
  onClose: () => void;
  userEmail?: string;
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

// 密码强度计算：弱/中/强
const getPasswordStrength = (pwd: string): { label: string; color: string; score: number } => {
  if (!pwd) return { label: "", color: "transparent", score: 0 };
  let score = 0;
  if (pwd.length >= 8) score++;
  if (pwd.length >= 12) score++;
  if (/[a-z]/.test(pwd)) score++;
  if (/[A-Z]/.test(pwd)) score++;
  if (/\d/.test(pwd)) score++;
  if (/[\W_]/.test(pwd)) score++;
  if (score <= 2) return { label: "弱", color: "#FF3B30", score: 1 };
  if (score <= 4) return { label: "中", color: "#FF9500", score: 2 };
  return { label: "强", color: "#34C759", score: 3 };
};

const PasswordStrengthBar = ({ pwd }: { pwd: string }) => {
  const strength = getPasswordStrength(pwd);
  if (!pwd) return null;
  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: 1, mt: 1 }}>
      <Box sx={{ display: "flex", gap: 0.5, flex: 1 }}>
        {[1, 2, 3].map((i) => (
          <Box
            key={i}
            sx={{
              height: 4,
              flex: 1,
              borderRadius: 2,
              backgroundColor: i <= strength.score ? strength.color : "#E0E0E0",
              transition: "background-color 0.3s ease",
            }}
          />
        ))}
      </Box>
      <span style={{ fontSize: 12, color: strength.color, minWidth: 16, fontWeight: 500 }}>
        {strength.label}
      </span>
    </Box>
  );
};

const ChangePasswordDialog = ({ open, onClose, userEmail }: ChangePasswordDialogProps) => {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [sendCodeLoading, setSendCodeLoading] = useState(false);
  const [changePassword, { isLoading }] = useChangePasswordMutation();
  const [sendPasswordCode] = useSendPasswordCodeMutation();

  React.useEffect(() => {
    if (open) {
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setVerificationCode("");
      setError("");
      setCodeSent(false);
      setCountdown(0);
    }
  }, [open]);

  // 倒计时逻辑
  useEffect(() => {
    if (countdown > 0) {
      const timer = setTimeout(() => setCountdown(countdown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [countdown]);

  const handleSendCode = async () => {
    if (!userEmail) {
      setError("无法获取当前用户邮箱，请重新登录后重试");
      return;
    }
    setSendCodeLoading(true);
    setError("");
    try {
      await sendPasswordCode(userEmail).unwrap();
      setCodeSent(true);
      setCountdown(60);
    } catch (err: unknown) {
      setError(extractErrorMessage(err) || "验证码发送失败，请稍后重试");
    } finally {
      setSendCodeLoading(false);
    }
  };

  const handleSubmit = async () => {
    if (!currentPassword) {
      setError("请输入当前密码");
      return;
    }
    if (!newPassword) {
      setError("请输入新密码");
      return;
    }
    // 与注册页保持一致的强密码校验
    const pwdError = validatePassword(newPassword);
    if (pwdError) {
      setError(pwdError);
      return;
    }
    // 新旧密码相同校验
    if (currentPassword === newPassword) {
      setError("新密码不能与当前密码相同");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("两次输入的新密码不一致");
      return;
    }
    const codeError = validateVerificationCode(verificationCode);
    if (codeError) {
      setError(codeError);
      return;
    }
    try {
      setError("");
      await changePassword({ currentPassword, newPassword, verificationCode }).unwrap();
      setSuccessMsg("密码修改成功");
      onClose();
    } catch (err: unknown) {
      setError(extractErrorMessage(err) || "密码修改失败，请重试");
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
          <LockOutlinedIcon sx={{ color: "#2F80ED", fontSize: 22 }} />
          <span style={{ fontWeight: 600, fontSize: 17 }}>修改密码</span>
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
          {userEmail && codeSent && (
            <Alert
              severity="info"
              sx={{
                mb: 2.5,
                borderRadius: 2,
                fontSize: 14,
              }}
            >
              验证码已发送至 {userEmail}
            </Alert>
          )}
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
          <TextField
            autoFocus
            margin="none"
            label="当前密码"
            type="password"
            fullWidth
            variant="outlined"
            value={currentPassword}
            onChange={(e) => {
              setCurrentPassword(e.target.value);
              if (error) setError("");
            }}
            disabled={isLoading}
            sx={{ ...FIELD_SX, mb: 2.5 }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <VpnKeyOutlinedIcon sx={{ color: "text.secondary", fontSize: 20 }} />
                </InputAdornment>
              ),
            }}
          />
          <TextField
            margin="none"
            label="新密码"
            type="password"
            fullWidth
            variant="outlined"
            value={newPassword}
            onChange={(e) => {
              setNewPassword(e.target.value);
              if (error) setError("");
            }}
            disabled={isLoading}
            sx={FIELD_SX}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <EnhancedEncryptionOutlinedIcon sx={{ color: "text.secondary", fontSize: 20 }} />
                </InputAdornment>
              ),
            }}
          />
          <PasswordStrengthBar pwd={newPassword} />
          <Box
            sx={{
              fontSize: 12,
              color: "text.secondary",
              mt: 0.5,
              mb: 2.5,
              lineHeight: 1.5,
            }}
          >
            {PWD_WARN}
          </Box>
          <TextField
            margin="none"
            label="确认新密码"
            type="password"
            fullWidth
            variant="outlined"
            value={confirmPassword}
            onChange={(e) => {
              setConfirmPassword(e.target.value);
              if (error) setError("");
            }}
            disabled={isLoading}
            sx={{ ...FIELD_SX, mb: 2.5 }}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <PasswordIcon sx={{ color: "text.secondary", fontSize: 20 }} />
                </InputAdornment>
              ),
            }}
          />
          <Box sx={{ display: "flex", gap: 1.5, alignItems: "flex-start" }}>
            <TextField
              margin="none"
              label="邮箱验证码"
              type="text"
              variant="outlined"
              placeholder="6位验证码"
              value={verificationCode}
              onChange={(e) => {
                setVerificationCode(e.target.value);
                if (error) setError("");
              }}
              onKeyDown={handleKeyDown}
              disabled={isLoading}
              sx={{ ...FIELD_SX, flex: 1 }}
              inputProps={{ maxLength: 6 }}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <MailOutlinedIcon sx={{ color: "text.secondary", fontSize: 20 }} />
                  </InputAdornment>
                ),
              }}
            />
            <Button
              onClick={handleSendCode}
              variant="outlined"
              size="small"
              disabled={countdown > 0 || sendCodeLoading || isLoading}
              sx={{
                minWidth: 110,
                height: 56,
                mt: 0,
                textTransform: "none",
                borderRadius: 2,
                borderColor: "#2F80ED",
                color: "#2F80ED",
                fontWeight: 500,
                "&:hover": {
                  borderColor: "#1A6DD4",
                  backgroundColor: "rgba(47, 128, 237, 0.04)",
                },
                "&:disabled": {
                  borderColor: "rgba(0,0,0,0.26)",
                  color: "rgba(0,0,0,0.26)",
                },
              }}
            >
              {countdown > 0 ? `${countdown}s` : sendCodeLoading ? "发送中..." : codeSent ? "重新发送" : "获取验证码"}
            </Button>
          </Box>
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
            {isLoading ? "修改中..." : "确认修改"}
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

export default ChangePasswordDialog;
