import { DateTime } from "luxon";
import { UpdateNoteType } from "notetypes";

const NOTIFICATION_ENABLED_KEY = "notePartner_notificationEnabled";
const NOTIFIED_REMINDERS_KEY = "notePartner_notifiedReminders";

/**
 * 请求浏览器通知权限
 */
export const requestNotificationPermission = async (): Promise<NotificationPermission> => {
  if (!("Notification" in window)) {
    console.warn("此浏览器不支持通知功能");
    return "denied";
  }
  const permission = await Notification.requestPermission();
  return permission;
};

/**
 * 获取当前通知权限状态
 */
export const getNotificationPermission = (): NotificationPermission => {
  if (!("Notification" in window)) {
    return "denied";
  }
  return Notification.permission;
};

/**
 * 检查浏览器通知是否已启用（用户偏好 + 权限均满足）
 */
export const isNotificationEnabled = (): boolean => {
  const enabled = localStorage.getItem(NOTIFICATION_ENABLED_KEY);
  return enabled === "true" && getNotificationPermission() === "granted";
};

/**
 * 设置浏览器通知启用/禁用（用户偏好）
 */
export const setNotificationEnabled = (enabled: boolean): void => {
  localStorage.setItem(NOTIFICATION_ENABLED_KEY, String(enabled));
};

/**
 * 获取已发送过通知的提醒ID集合，避免重复通知
 */
const getNotifiedReminders = (): Set<string> => {
  try {
    const raw = localStorage.getItem(NOTIFIED_REMINDERS_KEY);
    if (raw) {
      return new Set(JSON.parse(raw));
    }
  } catch {
    // ignore parse errors, return empty set below
  }
  return new Set();
};

/**
 * 记录已发送通知的提醒ID
 */
const addNotifiedReminder = (key: string): void => {
  const set = getNotifiedReminders();
  set.add(key);
  // 只保留最近200条记录，防止localStorage膨胀
  if (set.size > 200) {
    const arr = Array.from(set);
    const trimmed = arr.slice(arr.length - 200);
    localStorage.setItem(NOTIFIED_REMINDERS_KEY, JSON.stringify(trimmed));
  } else {
    localStorage.setItem(NOTIFIED_REMINDERS_KEY, JSON.stringify(Array.from(set)));
  }
};

/**
 * 发送浏览器通知
 */
const sendNotification = (note: UpdateNoteType): void => {
  if (!isNotificationEnabled()) return;

  const reminderKey = `${note.id}_${note.reminder}`;
  const notified = getNotifiedReminders();
  if (notified.has(reminderKey)) return;

  const title = note.title || "笔记提醒";
  const body = note.content
    ? note.content.length > 100
      ? note.content.substring(0, 100) + "..."
      : note.content
    : "你有一条笔记提醒到期了";

  const notification = new Notification(title, {
    body,
    icon: "/favicon.ico",
    tag: `note-reminder-${note.id}`,
  });

  notification.onclick = () => {
    window.focus();
    // 跳转到提醒页面
    window.location.hash = "/reminder";
    notification.close();
  };

  addNotifiedReminder(reminderKey);
};

/**
 * 检查所有带提醒的笔记，对到期的提醒发送通知
 * @param reminderNotes 带提醒的笔记数组（来自 RTK Query 缓存）
 */
export const checkAndSendNotifications = (
  reminderNotes: UpdateNoteType[]
): void => {
  if (!isNotificationEnabled()) return;
  if (!reminderNotes || reminderNotes.length === 0) return;

  const now = DateTime.now();

  reminderNotes.forEach((note) => {
    if (!note || !note.reminder) return;

    const reminderTime = DateTime.fromISO(note.reminder);
    // 提醒时间在当前时间之前或正好到期（1分钟窗口内）
    const diff = now.diff(reminderTime, "minutes").minutes;
    if (diff >= 0 && diff < 1) {
      sendNotification(note);
    }
  });
};

/**
 * 启动通知检查定时器，每分钟检查一次
 * @param getReminderNotes 获取提醒笔记数组的函数（来自 RTK Query 缓存）
 * @returns 定时器ID，可用于清除
 */
export const startNotificationChecker = (
  getReminderNotes: () => UpdateNoteType[]
): ReturnType<typeof setInterval> => {
  // 立即检查一次
  const notes = getReminderNotes();
  checkAndSendNotifications(notes);

  // 每分钟检查一次
  return setInterval(() => {
    const notes = getReminderNotes();
    checkAndSendNotifications(notes);
  }, 60 * 1000);
};

/**
 * 停止通知检查定时器
 */
export const stopNotificationChecker = (timerId: ReturnType<typeof setInterval>): void => {
  clearInterval(timerId);
};
