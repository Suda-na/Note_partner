import NotificationsActiveOutlinedIcon from "@mui/icons-material/NotificationsActiveOutlined";
import SearchOffIcon from "@mui/icons-material/SearchOff";
import WarningAmberOutlinedIcon from "@mui/icons-material/WarningAmberOutlined";
import EmptyState from "components/common/EmptyState";
import "./Reminder.scss";
import { notesApi } from "api/notesApi";
import { DateTime } from "luxon";
import React, { useCallback, useMemo, useState } from "react";
import DisplayNotes from "../components/notes/shownotes/DisplayNotes";
import withNote from "../components/notes/withNote";
import { UpdateNoteType } from "notetypes";
import useNoteSearch from "hooks/useNoteSearch";
import GradientCircularProgress from "components/navbar/GradientCircularProgress";

type ReminderTab = "all" | "expired" | "upcoming";

const Reminder = () => {
  const [activeTab, setActiveTab] = useState<ReminderTab>("all");

  const { data: reminderData, isLoading } = notesApi.useGetReminderNotesQuery();

  // 按提醒时间排序：最近的在前
  const sorted = useMemo(() => {
    const notes = reminderData?.notes || [];
    return [...notes].sort((a, b) => {
      const timeA = a.reminder ? DateTime.fromISO(a.reminder).toMillis() : Infinity;
      const timeB = b.reminder ? DateTime.fromISO(b.reminder).toMillis() : Infinity;
      return timeA - timeB;
    });
  }, [reminderData?.notes]);

  const pinnedNotes = useMemo(() => sorted.filter((n: UpdateNoteType) => n.pinned), [sorted]);
  const archivedNotes = useMemo(() => sorted.filter((n: UpdateNoteType) => n.archived), [sorted]);
  const othersNotes = useMemo(() => sorted.filter(
    (n: UpdateNoteType) => !n.pinned && !n.archived && !n.trashed
  ), [sorted]);

  const { isSearching, filterNotes } = useNoteSearch();

  const filteredPinnedNotes = useMemo(() => filterNotes(pinnedNotes), [pinnedNotes, filterNotes]);
  const filteredArchivedNotes = useMemo(() => filterNotes(archivedNotes), [archivedNotes, filterNotes]);
  const filteredOthersNotes = useMemo(() => filterNotes(othersNotes), [othersNotes, filterNotes]);

  // 过期检测
  const isExpired = (note: UpdateNoteType) =>
    note.reminder ? DateTime.fromISO(note.reminder) < DateTime.now() : false;

  // 根据 Tab 过滤
  const applyTabFilter = useCallback(
    (notes: UpdateNoteType[]) => {
      if (activeTab === "expired") return notes.filter(isExpired);
      if (activeTab === "upcoming") return notes.filter((n) => !isExpired(n));
      return notes;
    },
    [activeTab]
  );

  const tabPinnedNotes = useMemo(() => applyTabFilter(filteredPinnedNotes), [filteredPinnedNotes, applyTabFilter]);
  const tabArchivedNotes = useMemo(() => applyTabFilter(filteredArchivedNotes), [filteredArchivedNotes, applyTabFilter]);
  const tabOthersNotes = useMemo(() => applyTabFilter(filteredOthersNotes), [filteredOthersNotes, applyTabFilter]);

  const hasResults = tabPinnedNotes.length > 0 || tabArchivedNotes.length > 0 || tabOthersNotes.length > 0;
  const isEmpty = pinnedNotes.length === 0 && archivedNotes.length === 0 && othersNotes.length === 0;

  // 统计过期数量
  const allNotes = useMemo(() => [...pinnedNotes, ...archivedNotes, ...othersNotes], [pinnedNotes, archivedNotes, othersNotes]);
  const expiredCount = useMemo(() => allNotes.filter(isExpired).length, [allNotes]);
  const upcomingCount = useMemo(() => allNotes.filter((n) => !isExpired(n)).length, [allNotes]);

  // 加载状态
  if (isLoading) {
    return (
      <div className="container d-flex justify-content-center align-items-center" style={{ height: "50vh" }}>
        <GradientCircularProgress />
      </div>
    );
  }

  return (
    <div className="container">
      {/* 筛选 Tab */}
      {!isEmpty && (
        <div className="reminder-tabs">
          <button
            className={`reminder-tabs__btn ${activeTab === "all" ? "active" : ""}`}
            onClick={() => setActiveTab("all")}
          >
            全部
          </button>
          <button
            className={`reminder-tabs__btn ${activeTab === "expired" ? "active" : ""}`}
            onClick={() => setActiveTab("expired")}
          >
            <WarningAmberOutlinedIcon fontSize="small" />
            已过期 {expiredCount > 0 && <span>({expiredCount})</span>}
          </button>
          <button
            className={`reminder-tabs__btn ${activeTab === "upcoming" ? "active" : ""}`}
            onClick={() => setActiveTab("upcoming")}
          >
            未到期 {upcomingCount > 0 && <span>({upcomingCount})</span>}
          </button>
        </div>
      )}

      {/* 搜索结果计数 */}
      {isSearching && hasResults && (
        <div className="text-muted small mb-2 px-2">
          找到 {tabPinnedNotes.length + tabArchivedNotes.length + tabOthersNotes.length} 条匹配笔记
        </div>
      )}

      {tabPinnedNotes.length > 0 && (
        <>
          <h6 className="pin-heading">已置顶</h6>
          <DisplayNotes notes={tabPinnedNotes} />
        </>
      )}
      <br />

      {tabArchivedNotes.length > 0 && (
        <>
          <h6 className="pin-heading">归档</h6>
          <DisplayNotes notes={tabArchivedNotes} />
        </>
      )}
      <br />

      {tabOthersNotes.length > 0 && (
        <>
          <h6 className="pin-heading">其他</h6>
          <DisplayNotes notes={tabOthersNotes} />
        </>
      )}

      {/* 搜索无结果 */}
      {isSearching && !hasResults && (
        <EmptyState
          icon={<SearchOffIcon />}
          title="未找到匹配的笔记"
          description="尝试使用其他关键词搜索"
        />
      )}

      {/* 空状态：没有任何提醒笔记 */}
      {!isSearching && isEmpty && (
        <EmptyState
          icon={<NotificationsActiveOutlinedIcon />}
          title="带提醒的笔记将显示在这里"
          description="为笔记设置提醒，按时收到通知"
        />
      )}

      {/* Tab 筛选无结果 */}
      {!isSearching && !isEmpty && !hasResults && (
        <EmptyState
          icon={<WarningAmberOutlinedIcon />}
          title={activeTab === "expired" ? "没有已过期的提醒" : "没有未到期的提醒"}
          size="compact"
        />
      )}
    </div>
  );
};

export default withNote(Reminder);
