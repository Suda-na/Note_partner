import NotificationsNoneOutlinedIcon from "@mui/icons-material/NotificationsNoneOutlined";
import AccessTimeIcon from "@mui/icons-material/AccessTime";
import WarningAmberOutlinedIcon from "@mui/icons-material/WarningAmberOutlined";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutline";
import {
  Badge,
  Box,
  Button,
  Divider,
  IconButton,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Popover,
  Tooltip,
  Typography,
} from "@mui/material";
import { notesApi } from "api/notesApi";
import { DateTime } from "luxon";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { UpdateNoteType } from "notetypes";

/** 单条通知项 */
interface NotificationItem {
  id: string;
  note: UpdateNoteType;
  type: "expired" | "upcoming";
  title: string;
  subtitle: string;
  time: string;
}

const NotificationBell: React.FC = () => {
  const navigate = useNavigate();
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const open = Boolean(anchorEl);
  const loadingRef = useRef(false);

  // 使用懒加载查询
  const [triggerGetReminders, { data: reminderData }] =
    notesApi.useLazyGetReminderNotesQuery();

  /** 拉取通知数据 */
  const fetchNotifications = useCallback(() => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    triggerGetReminders()
      .finally(() => {
        loadingRef.current = false;
      });
  }, [triggerGetReminders]);

  // 定时刷新（30 秒），页面隐藏时暂停
  useEffect(() => {
    fetchNotifications();
    let interval: ReturnType<typeof setInterval> | null = null;

    const startPolling = () => {
      if (!interval) {
        fetchNotifications();
        interval = setInterval(fetchNotifications, 30000);
      }
    };

    const stopPolling = () => {
      if (interval) {
        clearInterval(interval);
        interval = null;
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        stopPolling();
      } else {
        startPolling();
      }
    };

    startPolling();
    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      stopPolling();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [fetchNotifications]);

  // 窗口获焦时刷新
  useEffect(() => {
    const handleFocus = () => fetchNotifications();
    window.addEventListener("focus", handleFocus);
    return () => window.removeEventListener("focus", handleFocus);
  }, [fetchNotifications]);

  /** 将提醒笔记转换为通知列表 */
  const notifications = useMemo<NotificationItem[]>(() => {
    const notes = reminderData?.notes || [];
    const now = DateTime.now();
    const items: NotificationItem[] = [];

    notes.forEach((note) => {
      if (!note.reminder) return;
      const reminderTime = DateTime.fromISO(note.reminder);
      const isExpired = reminderTime < now;
      const title = note.title || "无标题笔记";
      const truncated =
        title.length > 28 ? title.substring(0, 28) + "..." : title;

      if (isExpired) {
        const relative = reminderTime.toRelative() || "";
        items.push({
          id: `expired-${note.id}`,
          note,
          type: "expired",
          title: truncated,
          subtitle: "提醒已过期",
          time: relative,
        });
      } else {
        const diff = reminderTime.diff(now, ["days", "hours", "minutes"]);
        let timeStr: string;
        if (diff.days && diff.days >= 1) {
          if (diff.days >= 365) {
            timeStr = reminderTime.toFormat("yyyy-MM-dd");
          } else {
            timeStr = reminderTime.toFormat("MM-dd HH:mm");
          }
        } else if (diff.hours && diff.hours >= 1) {
          timeStr = `${Math.round(diff.hours + (diff.minutes || 0) / 60)} 小时后`;
        } else {
          const mins = Math.round(diff.minutes || 0);
          timeStr = mins <= 0 ? "刚刚" : `${mins} 分钟后`;
        }
        items.push({
          id: `upcoming-${note.id}`,
          note,
          type: "upcoming",
          title: truncated,
          subtitle: "即将到期",
          time: timeStr,
        });
      }
    });

    // 过期的排前面，同类型按时间升序
    items.sort((a, b) => {
      if (a.type !== b.type) return a.type === "expired" ? -1 : 1;
      const tA = a.note.reminder
        ? DateTime.fromISO(a.note.reminder).toMillis()
        : 0;
      const tB = b.note.reminder
        ? DateTime.fromISO(b.note.reminder).toMillis()
        : 0;
      return tA - tB;
    });

    return items;
  }, [reminderData?.notes]);

  const expiredCount = notifications.filter((n) => n.type === "expired").length;
  const upcomingCount = notifications.filter((n) => n.type === "upcoming").length;
  const totalCount = notifications.length;

  const handleOpen = (e: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(e.currentTarget);
    fetchNotifications();
  };

  const handleClose = () => setAnchorEl(null);

  const handleNotificationClick = (_item: NotificationItem) => {
    handleClose();
    navigate("/reminder");
  };

  const handleViewAll = () => {
    handleClose();
    navigate("/reminder");
  };

  return (
    <>
      <Tooltip title="通知">
        <IconButton
          color="inherit"
          size="small"
          onClick={handleOpen}
          sx={{ mr: 0.5 }}
        >
          <Badge
            badgeContent={expiredCount}
            color="error"
            max={99}
            sx={{
              "& .MuiBadge-badge": {
                fontSize: "0.65rem",
                height: 18,
                minWidth: 18,
              },
            }}
          >
            <NotificationsNoneOutlinedIcon fontSize="small" />
          </Badge>
        </IconButton>
      </Tooltip>

      <Popover
        open={open}
        anchorEl={anchorEl}
        onClose={handleClose}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{
          paper: {
            sx: {
              mt: 1,
              width: 340,
              maxHeight: 420,
              borderRadius: "12px",
              boxShadow: "0 8px 32px rgba(0,0,0,0.12)",
              overflow: "hidden",
            },
          },
        }}
      >
        {/* 头部 */}
        <Box
          sx={{
            px: 2,
            py: 1.5,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderBottom: "1px solid",
            borderColor: "divider",
          }}
        >
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
            通知
          </Typography>
          {totalCount > 0 && (
            <Typography
              variant="caption"
              sx={{ color: "text.secondary" }}
            >
              {expiredCount > 0 && `${expiredCount} 条已过期`}
              {expiredCount > 0 && upcomingCount > 0 && " · "}
              {upcomingCount > 0 && `${upcomingCount} 条即将到期`}
            </Typography>
          )}
        </Box>

        {/* 通知列表 */}
        {totalCount > 0 ? (
          <>
            <List
              sx={{
                py: 0,
                maxHeight: 320,
                overflowY: "auto",
                "&::-webkit-scrollbar": { width: 4 },
                "&::-webkit-scrollbar-thumb": {
                  background: "#ddd",
                  borderRadius: 4,
                },
              }}
            >
              {notifications.map((item, index) => (
                <React.Fragment key={item.id}>
                  <ListItemButton
                    onClick={() => handleNotificationClick(item)}
                    sx={{
                      px: 2,
                      py: 1.2,
                      "&:hover": { bgcolor: "action.hover" },
                    }}
                  >
                    <ListItemIcon sx={{ minWidth: 36 }}>
                      {item.type === "expired" ? (
                        <WarningAmberOutlinedIcon
                          fontSize="small"
                          sx={{ color: "#FF9500" }}
                        />
                      ) : (
                        <AccessTimeIcon
                          fontSize="small"
                          sx={{ color: "#2F80ED" }}
                        />
                      )}
                    </ListItemIcon>
                    <ListItemText
                      primary={
                        <Typography
                          variant="body2"
                          sx={{
                            fontWeight: item.type === "expired" ? 600 : 400,
                            color:
                              item.type === "expired"
                                ? "text.primary"
                                : "text.primary",
                            lineHeight: 1.4,
                          }}
                        >
                          {item.title}
                        </Typography>
                      }
                      secondary={
                        <Box
                          component="span"
                          sx={{
                            display: "flex",
                            alignItems: "center",
                            gap: 0.5,
                            mt: 0.3,
                          }}
                        >
                          <Typography
                            variant="caption"
                            component="span"
                            sx={{
                              color:
                                item.type === "expired"
                                  ? "#FF9500"
                                  : "#2F80ED",
                              fontWeight: 500,
                            }}
                          >
                            {item.subtitle}
                          </Typography>
                          <Typography
                            variant="caption"
                            component="span"
                            sx={{ color: "text.secondary" }}
                          >
                            · {item.time}
                          </Typography>
                        </Box>
                      }
                    />
                  </ListItemButton>
                  {index < notifications.length - 1 && (
                    <Divider component="li" sx={{ my: 0 }} />
                  )}
                </React.Fragment>
              ))}
            </List>

            {/* 底部操作 */}
            <Box
              sx={{
                p: 1,
                borderTop: "1px solid",
                borderColor: "divider",
                textAlign: "center",
              }}
            >
              <Button
                size="small"
                onClick={handleViewAll}
                sx={{
                  textTransform: "none",
                  fontSize: "0.8rem",
                  color: "#2F80ED",
                }}
              >
                查看全部提醒
              </Button>
            </Box>
          </>
        ) : (
          /* 空状态 */
          <Box
            sx={{
              py: 5,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 1,
            }}
          >
            <CheckCircleOutlineIcon
              sx={{ fontSize: 48, color: "#E0E0E0" }}
            />
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              暂无通知
            </Typography>
            <Typography variant="caption" sx={{ color: "text.disabled" }}>
              带提醒的笔记到期后会在这里显示
            </Typography>
          </Box>
        )}
      </Popover>
    </>
  );
};

export default NotificationBell;
