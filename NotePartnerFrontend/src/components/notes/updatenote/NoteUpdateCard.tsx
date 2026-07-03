import ArchiveOutlinedIcon from "@mui/icons-material/ArchiveOutlined";
import DeleteForeverOutlinedIcon from "@mui/icons-material/DeleteForeverOutlined";
import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import RestoreFromTrashIcon from "@mui/icons-material/RestoreFromTrash";
import SubjectIcon from "@mui/icons-material/Subject";
import LibraryAddCheckOutlinedIcon from "@mui/icons-material/LibraryAddCheckOutlined";
import NotificationAddOutlinedIcon from "@mui/icons-material/NotificationAddOutlined";
import NotificationsActiveOutlinedIcon from "@mui/icons-material/NotificationsActiveOutlined";
import PaletteOutlinedIcon from "@mui/icons-material/PaletteOutlined";
import PermMediaOutlinedIcon from "@mui/icons-material/PermMediaOutlined";
import PersonAddOutlinedIcon from "@mui/icons-material/PersonAddOutlined";
import PushPinIcon from "@mui/icons-material/PushPin";
import PushPinOutlinedIcon from "@mui/icons-material/PushPinOutlined";
import UnarchiveOutlinedIcon from "@mui/icons-material/UnarchiveOutlined";
import { Avatar, Chip, CircularProgress, IconButton, Tooltip } from "@mui/material";
import AddLabelIcon from "components/icons/AddLabelIcon";
import VersionHistory from "../version/VersionHistory";
import useModalNoteCard from "hooks/useModalNoteCard";
import { DateTime } from "luxon";
import React, { useCallback, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "redux/store";
import { SidebarMenus } from "utility/miscsUtils";
import zhCN from "i18n/zh-CN";
import ColorPalette from "../colorpalette/ColorPalette";
import ImagePreview from "../takenote/ImagePreview";
import DisplayCollaborator from "../shownotes/DisplayCollaborator";
import DisplayLabel from "../shownotes/LabelChip";
import ListItemContent from "../takenote/ListItemContent";
import AISummary from "../../ai/AISummary";
import AIWritingAssistant from "../../ai/AIWritingAssistant";
import AITagRecommend from "../../ai/AITagRecommend";
import ConfirmDialog from "components/common/ConfirmDialog";
import FolderSelector from "../FolderSelector";
import CollaborativeEditor, {
  CollaborativeEditorHandle,
  CollaborativeEditorStatus,
} from "components/editor/CollaborativeEditor";
import { addNewLabelToNote } from "api/requests/NoteRequests";
import { notesApi } from "api/notesApi";
import { labelsApi } from "api/labelsApi";
import { getAvatarUrl } from "api/serviceUtils";
import { insertNewLabelInNote } from "../../../redux/labels/labelSlice";
import { updateUserNote } from "../../../redux/notes/noteSlice";
import { savePendingEdit, setupOnlineSync, onSyncStatusChange, SyncStatus } from "utils/offlineStorage";

const NoteUpdateCard = () => {
  const {
    updateNoteContext,
    noteData,
    activeMenu,
  } = useModalNoteCard();
  const dispatch = useDispatch<AppDispatch>();

  // 设置笔记内容的辅助函数
  const setNoteContent = (content: string) => {
    if (updateNoteContext?.handleChange) {
      updateNoteContext.handleChange({
        target: { name: "content", value: content },
      } as React.ChangeEvent<HTMLInputElement>);
    }
  };

  // AI标签选择：创建新标签并关联到笔记
  const handleAITagSelect = async (tag: string) => {
    const noteId = updateNoteContext?.noteData?.id;
    if (!noteId) return;
    // 检查标签是否已存在
    const existingLabels = updateNoteContext?.noteData?.labelSet || [];
    if (existingLabels.find(l => l.labelName === tag)) {
      return; // 已有该标签，不重复添加
    }
    try {
      const response = await addNewLabelToNote(noteId, {
        labelName: tag,
        important: false,
      });
      const noteDto = response.data.object;
      const newLabel = noteDto.labelSet?.[noteDto.labelSet.length - 1];
      if (newLabel) {
        dispatch(insertNewLabelInNote(newLabel));
      }
      dispatch(updateUserNote());
      dispatch(notesApi.util.invalidateTags([{ type: "Notes", id: "LIST" }]));
      dispatch(labelsApi.util.invalidateTags(["Labels"]));
    } catch {
      // 标签添加失败，静默处理
    }
  };

  const loggedInUserData = useSelector(
    (state: RootState) => state.auth.authUserData
  );
  const isUpdateCardActive = updateNoteContext?.isUpdateCardActive;
  const isArchived = updateNoteContext?.isArchived;
  
  // 永久删除确认弹窗状态
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // 离线编辑状态
  const [, setOfflineMode] = useState(!navigator.onLine);
  const [, setSyncStatus] = useState<SyncStatus>("idle");

  // 监听网络状态变化和自动同步
  React.useEffect(() => {
    const handleOnline = () => setOfflineMode(false);
    const handleOffline = () => setOfflineMode(true);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    const cleanupSync = setupOnlineSync(async (noteId, data) => {
      // 使用 notesApi 触发更新（通过 dispatch）
      const result = await dispatch(
        notesApi.endpoints.updateNote.initiate({
          id: noteId,
          title: data.title,
          content: data.content,
        } as any)
      );
      return result;
    });
    const unsubscribeSync = onSyncStatusChange(setSyncStatus);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      cleanupSync();
      unsubscribeSync();
    };
  }, [dispatch]);

  // 实时协作编辑
  const commonNoteId = updateNoteContext?.noteData?.commonNoteId;

  // 协作状态：由 CollaborativeEditor 通过 onStatusChange 回传
  const [collabStatus, setCollabStatus] = useState<CollaborativeEditorStatus>({
    isConnected: false,
    onlineUsers: [],
    tokenError: null,
  });
  const editorRef = useRef<CollaborativeEditorHandle>(null);
  const { isConnected, onlineUsers, tokenError } = collabStatus;

  const handleCollabStatusChange = useCallback((status: CollaborativeEditorStatus) => {
    setCollabStatus(status);
  }, []);
  
  // 缓存 checkForChange 结果，避免单次渲染中重复调用 4 次
  const hasChange = !isArchived && updateNoteContext?.checkForChange();
  
  const formatReminderDate = (reminder: string): string => {
    if (!reminder) return "";
    const date = DateTime.fromISO(reminder);
    const now = DateTime.now();
    if (date.hasSame(now, "day")) {
      return `今天 ${date.toFormat("HH:mm")}`;
    } else if (date.hasSame(now.plus({ days: 1 }), "day")) {
      return `明天 ${date.toFormat("HH:mm")}`;
    } else {
      return date.toFormat(zhCN.date.format);
    }
  };
  
  const hasReminder = updateNoteContext?.noteData?.reminder;
  
  return (
    <>
    <form onSubmit={updateNoteContext?.handleNoteSubmit}>
      <div
        className="card"
        style={{
          height: "auto",
          backgroundColor: `${noteData?.color}`,
          width: "min(35rem, calc(100vw - 2rem))",
          maxHeight: "90vh",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}
      >
        <div className="card-body pb-2" style={{ overflowY: "auto", flex: "1 1 auto", minHeight: 0 }}>
          <div className="d-flex flex-row">
            <div className="input-group mb-3 ">
              <input
                type="text"
                className="form-control border-0 p-0 m-0 title"
                name="title"
                placeholder="标题"
                aria-label="标题"
                aria-describedby="basic-addon1"
                maxLength={500}
                readOnly={isArchived}
                style={{
                  backgroundColor: `${updateNoteContext?.noteData?.color}`,
                  cursor: isArchived ? "default" : "text",
                }}
                value={updateNoteContext?.noteData?.title ?? ""}
                onChange={updateNoteContext?.handleChange}
              />
            </div>
            <div className="">
              {activeMenu !== SidebarMenus.Archive && activeMenu !== SidebarMenus.Trash && (
              <Tooltip
                title={updateNoteContext?.noteData?.pinned ? "取消置顶" : "置顶"}
              >
                <IconButton onClick={updateNoteContext?.onModalPinClick}>
                  {updateNoteContext?.noteData?.pinned ? (
                    <PushPinIcon className="fs-4" />
                  ) : (
                    <PushPinOutlinedIcon className="fs-4 " />
                  )}{" "}
                </IconButton>
              </Tooltip>
              )}
            </div>
          </div>

          <div className="input-group mb-3" style={{ flexDirection: "column" }}>
            {/* 文本内容始终显示 */}
            <CollaborativeEditor
              ref={editorRef}
              commonNoteId={commonNoteId}
              user={loggedInUserData}
              initialContent={updateNoteContext?.noteData?.content ?? ""}
              enabled={!!commonNoteId && isUpdateCardActive && !isArchived}
              readOnly={isArchived}
              placeholder="写个笔记..."
              backgroundColor={updateNoteContext?.noteData?.color}
              onChange={(text) => {
                updateNoteContext?.handleChange({
                  target: { name: "content", value: text },
                } as React.ChangeEvent<HTMLInputElement>);
              }}
              onStatusChange={handleCollabStatusChange}
            />
            {/* 待办事项列表（如果有） */}
            {updateNoteContext?.noteData?.listItems && updateNoteContext.noteData.listItems.length > 0 && (
              <ListItemContent
                listItems={updateNoteContext.noteData.listItems}
                color={updateNoteContext?.noteData?.color || "#fff"}
                onAddListItem={updateNoteContext?.onAddListItem}
                onRemoveListItem={updateNoteContext?.onRemoveListItem}
                onToggleListItem={updateNoteContext?.onToggleListItem}
                onChangeListItem={updateNoteContext?.onChangeListItem}
                readOnly={isArchived}
              />
            )}
          </div>
          <ImagePreview
            images={updateNoteContext?.noteData?.images || []}
            onRemove={updateNoteContext?.onImageRemove}
            editable={!isArchived}
            color={updateNoteContext?.noteData?.color}
          />
          {updateNoteContext?.imageUploading && (
            <div className="d-flex align-items-center mb-2">
              <CircularProgress size={16} style={{ marginRight: "8px" }} />
              <span style={{ fontSize: "12px", color: "#5f6368" }}>上传中...</span>
            </div>
          )}
          {updateNoteContext?.imageError && (
            <div style={{ fontSize: "12px", color: "#d32f2f", marginBottom: "4px" }}>
              {updateNoteContext.imageError}
            </div>
          )}
          {updateNoteContext?.noteData?.collaboratorList?.length > 0 && (
            <div
              className="d-flex flex-wrap align-items-center"
              style={{ marginBottom: "4px" }}
            >
              {updateNoteContext?.noteData?.collaboratorList?.map(
                (collaborator, index) => {
                  return (
                    <DisplayCollaborator
                      key={`collab-${collaborator.id ?? collaborator.email ?? index}`}
                      collaborator={collaborator}
                      onCollabClick={updateNoteContext?.onCollaboratorClick}
                    />
                  );
                }
              )}
            </div>
          )}
          {/* 实时协作状态与在线协作者 */}
          {!!commonNoteId && !isArchived && (
            <div
              className="d-flex flex-wrap align-items-center"
              style={{ marginBottom: "8px", gap: "6px" }}
            >
              <Chip
                size="small"
                label={isConnected ? "协作中" : "未连接"}
                color={isConnected ? "success" : "error"}
                variant="outlined"
                sx={{ height: 24, fontSize: 11 }}
              />
              {isConnected ? (
                onlineUsers.length > 0 ? (
                  onlineUsers.map((user) => (
                    <Chip
                      key={user.id}
                      size="small"
                      avatar={
                        <Avatar
                          src={getAvatarUrl(user.avatar)}
                          sx={{ width: 18, height: 18, fontSize: 10 }}
                        >
                          {user.name?.charAt(0)?.toUpperCase() ?? "?"}
                        </Avatar>
                      }
                      label={`${user.name} 正在编辑`}
                      sx={{
                        height: 24,
                        fontSize: 11,
                        borderLeft: `3px solid ${user.color}`,
                        "& .MuiChip-avatar": { ml: 0.5 },
                      }}
                      variant="outlined"
                    />
                  ))
                ) : (
                  <span style={{ fontSize: 12, color: "#5f6368" }}>仅你在线</span>
                )
              ) : (
                <span style={{ fontSize: 12, color: "#5f6368" }}>
                  {tokenError || "等待协作连接..."}
                </span>
              )}
            </div>
          )}
          {updateNoteContext?.noteData?.labelSet?.length > 0 && (
            <div
              className="d-flex flex-wrap align-items-center"
              style={{ marginBottom: "4px" }}
            >
              {updateNoteContext?.noteData?.labelSet?.map((label) => {
                return (
                  <DisplayLabel
                    key={label.id}
                    label={label}
                    onLabelRemoveClick={updateNoteContext?.onLabelRemoveClick}
                    readOnly={false}
                  />
                );
              })}
            </div>
          )}
          {hasReminder && (
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "4px",
                padding: "4px 8px",
                background: "rgba(25, 118, 210, 0.08)",
                borderRadius: "4px",
                fontSize: "12px",
                color: "#1976d2",
                fontWeight: 500,
                marginTop: "8px",
              }}
            >
              <NotificationsActiveOutlinedIcon style={{ fontSize: "16px" }} />
              {formatReminderDate(hasReminder)}
            </div>
          )}
          {/* AI功能组件 - 归档/回收站笔记不显示 */}
          {!isArchived && activeMenu !== SidebarMenus.Trash && (
            <div style={{ marginTop: '16px' }}>
              <AISummary
                content={updateNoteContext?.noteData?.content ?? ''}
                onApply={(summary) => setNoteContent(`## 摘要\n${summary}\n\n---\n\n${updateNoteContext?.noteData?.content ?? ''}`)}
              />
              <AIWritingAssistant
                content={updateNoteContext?.noteData?.content ?? ''}
                onApply={(result) => setNoteContent(result)}
              />
              <AITagRecommend
                content={updateNoteContext?.noteData?.content ?? ''}
                existingLabels={updateNoteContext?.noteData?.labelSet?.map(l => l.labelName) ?? []}
                onTagSelect={handleAITagSelect}
              />
            </div>
          )}
          <div
            className="collapse"
            id="collapsePalette"
            ref={updateNoteContext?.colorPaletteRef}
          >
            <div
              className="card border-light position-absolute"
              style={{
                width: "190px",
                top: "95%",
                left: "30%",
                zIndex: 1500,
                boxShadow: "0 8px 24px rgba(0, 0, 0, 0.15)",
                borderRadius: "12px",
              }}
            >
              <div className="card-body align-items-center">
                <ColorPalette
                  color={updateNoteContext?.noteData?.color}
                  onChangeColor={updateNoteContext?.changeColorClick}
                />
              </div>
            </div>
          </div>

          {updateNoteContext?.noteData?.updatedAt !== null && (
            <div
              className="d-flex justify-content-end"
              style={{ fontSize: "10px", color: "#212529" }}
            >
              <div>
                <span>编辑于：</span>
                <span>{updateNoteContext?.getEditedDate()}</span>
              </div>
              {/* <div className="column">
        <span>by:</span>
        <span>{noteData?.updatedBy?.email}</span>
      </div> */}
            </div>
          )}

          <div className="d-flex flex-row justify-content-between mt-1">
            {activeMenu === SidebarMenus.Trash ? (
              <>
                <div className="col-1">
                  <Tooltip title="恢复笔记">
                    <IconButton onClick={updateNoteContext?.onDeleteClick}>
                      <RestoreFromTrashIcon className="fs-6" />
                    </IconButton>
                  </Tooltip>
                </div>
                <div className="col-1">
                  <Tooltip title="永久删除">
                    <IconButton onClick={() => setShowDeleteConfirm(true)}>
                      <DeleteForeverOutlinedIcon className="fs-6" style={{ color: "#d32f2f" }} />
                    </IconButton>
                  </Tooltip>
                </div>
              </>
            ) : isArchived ? (
              // 归档笔记只显示取消归档按钮
              <>
                <div className="col-1">
                  <Tooltip title="取消归档">
                    <IconButton onClick={updateNoteContext?.onArchiveClick}>
                      <UnarchiveOutlinedIcon className="fs-6" />
                    </IconButton>
                  </Tooltip>
                </div>
              </>
            ) : (
              <>
                <div className="col-1">
                  <Tooltip title={updateNoteContext?.noteData?.reminder ? "修改提醒" : "添加提醒"}>
                    <IconButton onClick={(e) => updateNoteContext?.onReminderClick(e)}>
                      {updateNoteContext?.noteData?.reminder ? (
                        <NotificationsActiveOutlinedIcon className="fs-6" style={{ color: "#1976d2" }} />
                      ) : (
                        <NotificationAddOutlinedIcon className="fs-6" />
                      )}
                    </IconButton>
                  </Tooltip>
                </div>
                <div className="col-1">
                  <Tooltip title="添加图片">
                    <IconButton onClick={updateNoteContext?.onImageClick}>
                      <PermMediaOutlinedIcon className="fs-6" />
                    </IconButton>
                  </Tooltip>
                </div>
                <div className="col-1">
                  <Tooltip title="添加协作者">
                    <IconButton onClick={updateNoteContext?.onCollaboratorClick}>
                      <PersonAddOutlinedIcon className="fs-6" />
                    </IconButton>
                  </Tooltip>
                </div>
                <div className="col-1">
                  <Tooltip title={activeMenu === SidebarMenus.Archive ? "取消归档" : "归档笔记"}>
                    <IconButton onClick={updateNoteContext?.onArchiveClick}>
                      {activeMenu === SidebarMenus.Archive ? (
                        <UnarchiveOutlinedIcon className="fs-6" />
                      ) : (
                        <ArchiveOutlinedIcon className="fs-6" />
                      )}
                    </IconButton>
                  </Tooltip>
                </div>
                <div className="col-1">
                  <div
                    className="col-2 position-relative"
                  >
                    <Tooltip
                      open={!!updateNoteContext?.isOpenColorTooltip}
                      onClose={updateNoteContext?.handleColorTooltipClose}
                      onOpen={updateNoteContext?.handleColorTooltipOpen}
                      title="更改颜色"
                    >
                      <IconButton onClick={updateNoteContext?.toggleColorPalette}>
                        <PaletteOutlinedIcon className="fs-6" />
                      </IconButton>
                    </Tooltip>
                  </div>
                </div>

                <div className="col-1">
                  <Tooltip title={updateNoteContext?.noteData?.trashed ? "恢复笔记" : "删除笔记"}>
                    <IconButton onClick={updateNoteContext?.onDeleteClick}>
                      {updateNoteContext?.noteData?.trashed ? (
                        <RestoreFromTrashIcon className="fs-6" />
                      ) : (
                        <DeleteOutlinedIcon className="fs-6" />
                      )}
                    </IconButton>
                  </Tooltip>
                </div>
                <div className="col-1">
                  <Tooltip title="添加标签">
                    <IconButton onClick={updateNoteContext?.onLabelAddIconClick}>
                      <AddLabelIcon
                        style={{
                          position: "relative",
                          display: "inline-block",
                          width: "20px",
                          height: "20px",
                        }}
                      />
                    </IconButton>
                  </Tooltip>
                </div>
                <div className="col-1">
                  <FolderSelector
                    currentFolderId={updateNoteContext?.noteData?.folderId}
                    onSelect={(folderId) => {
                      if (updateNoteContext?.handleChange) {
                        updateNoteContext.handleChange({
                        target: { name: "folderId", value: folderId ?? null },
                      } as any);
                    }
                  }}
                  tooltip="移动到目录"
                  />
                </div>
                <div className="col-1">
                  <VersionHistory
                    noteId={updateNoteContext?.noteData?.commonNoteId ?? updateNoteContext?.noteData?.id}
                    currentContent={updateNoteContext?.noteData?.content}
                    currentTitle={updateNoteContext?.noteData?.title}
                    onRestore={(version) => {
                      // 恢复版本内容：同步更新表单状态与 Yjs 文档
                      if (updateNoteContext?.handleChange) {
                        updateNoteContext.handleChange({
                          target: { name: "title", value: version.title },
                        } as React.ChangeEvent<HTMLInputElement>);
                        updateNoteContext.handleChange({
                          target: { name: "content", value: version.content },
                        } as React.ChangeEvent<HTMLInputElement>);
                      }
                      // 替换 Yjs 文档内容，确保协作者与远端同步看到恢复后的版本，
                      // 否则 CRDT 仍持有旧内容会在下次同步时覆盖恢复结果。
                      editorRef.current?.replaceContent(version.content);
                      if (!navigator.onLine) {
                        // 离线时暂存到 IndexedDB
                        const noteId = updateNoteContext?.noteData?.commonNoteId ?? updateNoteContext?.noteData?.id ?? 0;
                        savePendingEdit({ noteId, title: version.title, content: version.content });
                      } else {
                        // 在线时延迟自动提交
                        setTimeout(() => {
                          updateNoteContext?.handleNoteSubmit(
                            {
                              preventDefault: () => {},
                            } as React.FormEvent<HTMLFormElement>,
                            { closeAfterSave: false }
                          );
                        }, 500);
                      }
                    }}
                  />
                </div>
                <div className="col-1">
                  <Tooltip title={updateNoteContext?.isListNote ? "文本" : "添加列表"}>
                    <IconButton onClick={updateNoteContext?.onCheckboxIconClick}>
                      {updateNoteContext?.isListNote ? (
                        <SubjectIcon className="fs-6" />
                      ) : (
                        <LibraryAddCheckOutlinedIcon className="fs-6" />
                      )}
                    </IconButton>
                  </Tooltip>
                </div>
              </>
            )}
            <Tooltip
              title={
                isArchived ? "关闭" : (hasChange ? "保存笔记" : "关闭笔记")
              }
            >
              <button
                type={hasChange ? "submit" : "button"}
                className="btn btn-sm fw-medium"
                onClick={
                  hasChange
                    ? () => {}
                    : updateNoteContext?.handleNoteCardClose
                }
              >
                {isArchived ? "关闭" : (hasChange ? "保存" : "关闭")}
              </button>
            </Tooltip>
          </div>
        </div>
      </div>
    </form>
    {/* 永久删除确认弹窗 */}
    <ConfirmDialog
      open={showDeleteConfirm}
      title="永久删除笔记"
      message="此操作不可恢复，笔记将被永久删除。确定要继续吗？"
      confirmLabel="永久删除"
      confirmColor="error"
      onConfirm={() => {
        setShowDeleteConfirm(false);
        updateNoteContext?.onPermanentDeleteClick();
      }}
      onCancel={() => setShowDeleteConfirm(false)}
    />
    </>
  );
};

export default NoteUpdateCard;
