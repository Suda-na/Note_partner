import AddAlarmOutlinedIcon from "@mui/icons-material/AddAlarmOutlined";
import AlarmOffOutlinedIcon from "@mui/icons-material/AlarmOffOutlined";
import AlarmOnOutlinedIcon from "@mui/icons-material/AlarmOnOutlined";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import DateRangeOutlinedIcon from "@mui/icons-material/DateRangeOutlined";
import { Box, Button, List, ListItemButton, ListItemIcon, ListItemText, Popover } from "@mui/material";
import { DateTime } from "luxon";
import React, { useState } from "react";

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

  const fmt = "yyyy-MM-dd'T'HH:mm:ss";

  const getTodayTime = () => DateTime.now().plus({ hours: 1 }).toFormat(fmt);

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

  const handleCustomConfirm = () => {
    if (customDateTime) {
      const formatted = DateTime.fromISO(customDateTime).toFormat(fmt);
      onReminderSelect(formatted);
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
            onChange={(e) => setCustomDateTime(e.target.value)}
            style={{
              width: "100%",
              padding: "8px 12px",
              border: "1px solid #dadce0",
              borderRadius: "4px",
              fontSize: "14px",
              outline: "none",
              color: "#202124",
            }}
          />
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
                  onReminderSelect(option.value);
                  onClose();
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
        </List>
      )}
    </Popover>
  );
};

export default ReminderPicker;
