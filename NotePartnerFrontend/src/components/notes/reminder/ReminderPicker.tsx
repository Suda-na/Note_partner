import AddAlarmOutlinedIcon from "@mui/icons-material/AddAlarmOutlined";
import AlarmOffOutlinedIcon from "@mui/icons-material/AlarmOffOutlined";
import AlarmOnOutlinedIcon from "@mui/icons-material/AlarmOnOutlined";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import DateRangeOutlinedIcon from "@mui/icons-material/DateRangeOutlined";
import NotificationsActiveOutlinedIcon from "@mui/icons-material/NotificationsActiveOutlined";
import NotificationsOffOutlinedIcon from "@mui/icons-material/NotificationsOffOutlined";
import { Box, Button, List, ListItemButton, ListItemIcon, ListItemText, Popover, Switch, Tooltip, Typography } from "@mui/material";
import { DateTime } from "luxon";
import React, { useEffect, useState } from "react";
import {
  getNotificationPermission,
  isNotificationEnabled,
  requestNotificationPermission,
  setNotificationEnabled,
} from "utility/notificationUtils";

interface ReminderPickerProps {
  anchorEl: HTMLElement | null;
  onClose: () => void;
  onReminderSelect: (reminder: string) => void;
  currentReminder?: string;
}

const ReminderPicker: React.FC<ReminderPickerProps> = ({
  anchorEl,
  onClose,
  onReminderSelect,
  currentReminder,
}) => {
  const open = Boolean(anchorEl);
  const id = open ? "reminder-popover" : undefined;
  const [showCustomPicker, setShowCustomPicker] = useState(false);
  const [customDateTime, setCustomDateTime] = useState("");
  const [customError, setCustomError] = useState("");
  const [notificationOn, setNotificationOn] = useState(() => isNotificationEnabled());

  useEffect(() => {
    setNotificationOn(isNotificationEnabled());
  }, [open]);

  const fmt = "yyyy-MM-dd'T'HH:mm:ss";

  const getTodayTime = () => {
    const dt = DateTime.now().plus({ hours: 1 });
    // 如果 +1h 后跨天，归到"明天"分类
    if (!dt.hasSame(DateTime.now(), "day")) {
      return DateTime.now().plus({ days: 1 }).set({ hour: 9, minute: 0, second: 0 }).toFormat(fmt);
    }
    return dt.toFormat(fmt);
  };

  const getTomorrowTime = () =>
    DateTime.now().plus({ days: 1 }).set({ hour: 9, minute: 0, second: 0 }).toFormat(fmt);

  const getNextWeekTime = () =>
    DateTime.now().plus({ weeks: 1 }).set({ hour: 9, minute: 0, second: 0 }).toFormat(fmt);

  const formatDisplayDate = (dateString: string): string => {
    const date = DateTime.fromISO(dateString);
    const now = DateTime.now();

    if (date.hasSame(now, "day")) {
      return `今天 ${date.toFormat("HH:mm")}`;
    } else if (date.hasSame(now.plus({ days: 1 }), "day")) {
      return `明天 ${date.toFormat("HH:mm")}`;
    } else {
      return date.toFormat("MMM dd");
    }
  };

  const handleRemoveReminder = () => {
    onReminderSelect("");
    onClose();
  };

  const handleNotificationToggle = async () => {
    if (!notificationOn) {
      // 开启通知：先请求权限
      const permission = await requestNotificationPermission();
      if (permission === "granted") {
        setNotificationEnabled(true);
        setNotificationOn(true);
      } else {
        setNotificationEnabled(false);
        setNotificationOn(false);
      }
    } else {
      setNotificationEnabled(false);
      setNotificationOn(false);
    }
  };

  const handleReminderSelect = async (value: string) => {
    // 首次设置提醒时，如果通知未开启，自动请求权限
    if (value && !isNotificationEnabled() && getNotificationPermission() === "default") {
      const permission = await requestNotificationPermission();
      if (permission === "granted") {
        setNotificationEnabled(true);
        setNotificationOn(true);
      }
    }
    onReminderSelect(value);
    onClose();
  };

  const handleCustomConfirm = async () => {
    if (customDateTime) {
      const dt = DateTime.fromISO(customDateTime);
      if (!dt.isValid) {
        setCustomError("无效的日期时间格式");
        return;
      }
      if (dt < DateTime.now()) {
        setCustomError("提醒时间不能早于当前时间");
        return;
      }
      setCustomError("");
      const formatted = dt.toFormat(fmt);
      await handleReminderSelect(formatted);
    }
    setShowCustomPicker(false);
    setCustomDateTime("");
    onClose();
  };

  const handleClose = () => {
    setShowCustomPicker(false);
    setCustomDateTime("");
    onClose();
  };

  const reminderOptions = [
    {
      icon: <AlarmOnOutlinedIcon />,
      text: "今天",
      subText: formatDisplayDate(getTodayTime()),
      value: getTodayTime(),
    },
    {
      icon: <AlarmOnOutlinedIcon />,
      text: "明天",
      subText: formatDisplayDate(getTomorrowTime()),
      value: getTomorrowTime(),
    },
    {
      icon: <DateRangeOutlinedIcon />,
      text: "下周",
      subText: formatDisplayDate(getNextWeekTime()),
      value: getNextWeekTime(),
    },
    {
      icon: <AddAlarmOutlinedIcon />,
      text: "自定义日期和时间",
      value: "custom",
      isCustom: true,
    },
    {
      icon: <AlarmOffOutlinedIcon />,
      text: "移除提醒",
      value: "remove",
      isRemove: true,
    },
  ];

  return (
    <Popover
      id={id}
      open={open}
      anchorEl={anchorEl}
      onClose={handleClose}
      anchorOrigin={{
        vertical: "bottom",
        horizontal: "left",
      }}
      transformOrigin={{
        vertical: "top",
        horizontal: "left",
      }}
      PaperProps={{
        style: { width: "280px" },
      }}
    >
      {showCustomPicker ? (
        <Box sx={{ p: 2 }}>
          <Box sx={{ display: "flex", alignItems: "center", mb: 2 }}>
            <Button
              size="small"
              startIcon={<ArrowBackIcon />}
              onClick={() => {
                setShowCustomPicker(false);
                setCustomDateTime("");
              }}
              sx={{ minWidth: "auto", textTransform: "none", color: "#5f6368" }}
            >
              返回
            </Button>
          </Box>
          <ListItemText
            primary="选择日期和时间"
            primaryTypographyProps={{
              fontWeight: "bold",
              fontSize: "14px",
              color: "#202124",
              mb: 1,
            }}
          />
          <input
            type="datetime-local"
            value={customDateTime}
            onChange={(e) => { setCustomDateTime(e.target.value); setCustomError(""); }}
            style={{
              width: "100%",
              padding: "8px 12px",
              border: customError ? "1px solid #d32f2f" : "1px solid #dadce0",
              borderRadius: "4px",
              fontSize: "14px",
              outline: "none",
              color: "#202124",
            }}
          />
          {customError && (
            <Typography fontSize="12px" color="#d32f2f" sx={{ mt: 0.5 }}>
              {customError}
            </Typography>
          )}
          <Box sx={{ display: "flex", justifyContent: "flex-end", mt: 2, gap: 1 }}>
            <Button
              size="small"
              onClick={handleClose}
              sx={{ textTransform: "none", color: "#5f6368" }}
            >
              取消
            </Button>
            <Button
              size="small"
              variant="contained"
              disabled={!customDateTime}
              onClick={handleCustomConfirm}
              sx={{ textTransform: "none" }}
            >
              确认
            </Button>
          </Box>
        </Box>
      ) : (
        <List dense>
          <ListItemButton disabled sx={{ pb: 1 }}>
            <ListItemText
              primary="设置提醒"
              primaryTypographyProps={{
                fontWeight: "bold",
                fontSize: "14px",
                color: "#202124",
              }}
            />
          </ListItemButton>
          {reminderOptions.map((option, index) => (
            <ListItemButton
              key={index}
              onClick={() => {
                if (option.isCustom) {
                  setShowCustomPicker(true);
                } else if (option.isRemove) {
                  handleRemoveReminder();
                } else {
                  handleReminderSelect(option.value);
                }
              }}
              sx={{
                borderRadius: "8px",
                mx: 1,
                mb: option.isRemove ? 0 : 0.5,
                "&:hover": {
                  backgroundColor: "rgba(0, 0, 0, 0.04)",
                },
              }}
            >
              <ListItemIcon sx={{ minWidth: "32px" }}>{option.icon}</ListItemIcon>
              <ListItemText
                primary={option.text}
                secondary={option.subText}
                primaryTypographyProps={{
                  fontSize: "14px",
                  color: "#202124",
                }}
                secondaryTypographyProps={{
                  fontSize: "12px",
                  color: "#5f6368",
                }}
              />
            </ListItemButton>
          ))}
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              mx: 1,
              mt: 1,
              px: 1,
              py: 0.5,
              borderRadius: "8px",
              "&:hover": {
                backgroundColor: "rgba(0, 0, 0, 0.04)",
              },
            }}
          >
            <Box sx={{ display: "flex", alignItems: "center" }}>
              <ListItemIcon sx={{ minWidth: "32px" }}>
                {notificationOn ? (
                  <NotificationsActiveOutlinedIcon />
                ) : (
                  <NotificationsOffOutlinedIcon />
                )}
              </ListItemIcon>
              <ListItemText
                primary={
                  <Tooltip
                    title={
                      getNotificationPermission() === "denied"
                        ? "浏览器通知权限已被拒绝，请在浏览器设置中允许通知"
                        : "开启后，提醒到期时会弹出浏览器通知"
                    }
                    placement="top"
                  >
                    <Typography fontSize="14px" color="#202124">
                      浏览器通知
                    </Typography>
                  </Tooltip>
                }
                secondary={
                  getNotificationPermission() === "denied"
                    ? "权限已拒绝"
                    : notificationOn
                    ? "已开启"
                    : "未开启"
                }
                secondaryTypographyProps={{
                  fontSize: "12px",
                  color: getNotificationPermission() === "denied" ? "#d32f2f" : "#5f6368",
                }}
              />
            </Box>
            <Switch
              size="small"
              checked={notificationOn}
              onChange={handleNotificationToggle}
              disabled={getNotificationPermission() === "denied"}
              color="primary"
            />
          </Box>
        </List>
      )}
    </Popover>
  );
};

export default ReminderPicker;
