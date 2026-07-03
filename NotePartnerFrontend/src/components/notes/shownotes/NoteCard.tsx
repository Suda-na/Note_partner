import ArchiveOutlinedIcon from "@mui/icons-material/ArchiveOutlined";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import DeleteForeverOutlinedIcon from "@mui/icons-material/DeleteForeverOutlined";
import RestoreFromTrashIcon from "@mui/icons-material/RestoreFromTrash";
import SubjectIcon from "@mui/icons-material/Subject";
import LibraryAddCheckOutlinedIcon from "@mui/icons-material/LibraryAddCheckOutlined";
import MoreVertOutlinedIcon from "@mui/icons-material/MoreVertOutlined";
import NotificationAddOutlinedIcon from "@mui/icons-material/NotificationAddOutlined";
import NotificationsActiveOutlinedIcon from "@mui/icons-material/NotificationsActiveOutlined";
import PaletteOutlinedIcon from "@mui/icons-material/PaletteOutlined";
import PermMediaOutlinedIcon from "@mui/icons-material/PermMediaOutlined";
import PersonAddOutlinedIcon from "@mui/icons-material/PersonAddOutlined";
import PushPinIcon from "@mui/icons-material/PushPin";
import PushPinOutlinedIcon from "@mui/icons-material/PushPinOutlined";
import UnarchiveOutlinedIcon from "@mui/icons-material/UnarchiveOutlined";
import {
  Checkbox,
  IconButton,
  ListItemIcon,
  ListItemText,
  MenuItem,
  Modal,
  Snackbar,
  Alert,
  Tooltip,
} from "@mui/material";
import { DateTime } from "luxon";
import AddLabelIcon from "components/icons/AddLabelIcon";
import { useUpdateNote } from "contexts/hooks/useUpdateNote";
import { useHoveredNote } from "contexts/HoveredNoteContext";
import React, { useState } from "react";
import { useSelector } from "react-redux";
import { RootState } from "redux/store";
import { SidebarMenus } from "utility/miscsUtils";
import zhCN from "i18n/zh-CN";
import "./NoteCard.scss";
import ColorPalette from "../colorpalette/ColorPalette";
import ImagePreview from "../takenote/ImagePreview";
import NoteSkeletonLoader from "../loaders/NoteSkeletonLoader";
import DisplayCollaborator from "./DisplayCollaborator";
import DisplayLabel from "./LabelChip";
import ModalNoteCard from "./ModalNoteCard";

function NoteCard() {
  const updateNoteContext = useUpdateNote();
  const isGridView = useSelector((state: RootState) => state.menus.isGridView);
  const { selectedNoteId } = useHoveredNote();
  const noteId = updateNoteContext?.noteData?.id;
  const isKeyboardSelected = selectedNoteId != null && selectedNoteId === noteId;
  
  // 颜色按钮和弹窗位置状态
  const colorButtonRef = React.useRef<HTMLButtonElement>(null);
  const [colorPalettePos, setColorPalettePos] = useState<{ top: number; left: number } | null>(null);
  const [showColorPalette, setShowColorPalette] = useState(false);

  // 更多按钮和菜单位置状态
  const moreButtonRef = React.useRef<HTMLButtonElement>(null);
  const [moreMenuPos, setMoreMenuPos] = useState<{ top: number; left: number } | null>(null);
  const [showMoreMenu, setShowMoreMenu] = React.useState(false);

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
  const isArchived = updateNoteContext?.isArchived;

  // 计算颜色弹窗位置（使用 fixed 定位避免被遮挡）
  const calculateColorPalettePosition = () => {
    if (colorButtonRef.current) {
      const rect = colorButtonRef.current.getBoundingClientRect();
      setColorPalettePos({
        top: rect.bottom + 4,
        left: Math.min(rect.left - 60, window.innerWidth - 210),
      });
    }
  };

  // 处理颜色按钮点击
  const handleColorButtonClick = () => {
    if (!showColorPalette) {
      calculateColorPalettePosition();
      setShowColorPalette(true);
    } else {
      setShowColorPalette(false);
    }
    updateNoteContext?.toggleColorPalette();
  };

  // 关闭颜色弹窗
  const handleCloseColorPalette = () => {
    setShowColorPalette(false);
  };

  // 计算更多菜单位置（使用 fixed 定位避免被遮挡）
  const calculateMoreMenuPosition = () => {
    if (moreButtonRef.current) {
      const rect = moreButtonRef.current.getBoundingClientRect();
      setMoreMenuPos({
        top: rect.bottom + 4,
        left: Math.min(rect.right - 160, window.innerWidth - 175),
      });
    }
  };

  // 处理更多按钮点击
  const handleMoreButtonClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (!showMoreMenu) {
      calculateMoreMenuPosition();
      setShowMoreMenu(true);
    } else {
      setShowMoreMenu(false);
    }
    updateNoteContext?.onMoreClick(e);
  };

  // 关闭更多菜单
  const handleCloseMoreMenu = () => {
    setShowMoreMenu(false);
  };

  // 点击外部关闭弹窗
  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      // 处理颜色弹窗
      if (showColorPalette && colorButtonRef.current && !colorButtonRef.current.contains(event.target as Node)) {
        const target = event.target as HTMLElement;
        if (!target.closest('.color-palette-popup')) {
          setShowColorPalette(false);
        }
      }
      
      // 处理更多菜单
      if (showMoreMenu && moreButtonRef.current && !moreButtonRef.current.contains(event.target as Node)) {
        const target = event.target as HTMLElement;
        if (!target.closest('.more-menu-popup')) {
          setShowMoreMenu(false);
        }
      }
    };
    
    if (showColorPalette || showMoreMenu) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showColorPalette, showMoreMenu]);

  return (
    <>
      <Snackbar
        open={!!updateNoteContext?.fetchError}
        autoHideDuration={4000}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
        onClose={() => {}}
      >
        <Alert severity="error" variant="filled">
          {updateNoteContext?.fetchError}
        </Alert>
      </Snackbar>
      <Snackbar
        open={updateNoteContext?.copySuccess ?? false}
        autoHideDuration={3000}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
        onClose={() => updateNoteContext?.setCopySuccess(false)}
      >
        <Alert severity="success" variant="filled">
          笔记已复制
        </Alert>
      </Snackbar>
      {updateNoteContext?.loading ? (
        <NoteSkeletonLoader />
      ) : (
        <div
          data-note-id={updateNoteContext?.noteData?.id}
          className={`note-card-wrap ${!isGridView ? 'note-card-wrap--list' : ''} ${isArchived ? 'note-card-wrap--archived' : ''} ${isKeyboardSelected ? 'note-card-wrap--keyboard-selected' : ''}`}
          style={{
            backgroundColor: updateNoteContext?.noteData?.color || '#ffffff',
          }}
        >
          <Modal
            open={!!updateNoteContext?.isUpdateCardActive}
            onClose={updateNoteContext?.handleNoteCardClose}
            aria-labelledby="modal-modal-title"
            aria-describedby="modal-modal-description"
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <ModalNoteCard />
          </Modal>
          <div className="card-body pb-2" ref={updateNoteContext?.noteRef}>
            <div className="note-card-wrap__header">
              <input
                type="text"
                readOnly
                className="note-card-wrap__title"
                aria-label={zhCN.note.title}
                aria-describedby="basic-addon1"
                style={{
                  backgroundColor: `${updateNoteContext?.noteData?.color}`,
                  cursor: "default",
                }}
                value={updateNoteContext?.noteData?.title ?? ""}
              />
              <div ref={updateNoteContext?.pinIconRef} className={`note-card-wrap__pin ${updateNoteContext?.noteData?.pinned ? 'note-card-wrap__pin--pinned' : ''}`}>
                {updateNoteContext?.activeMenu !== SidebarMenus.Archive && updateNoteContext?.activeMenu !== SidebarMenus.Trash && (
                <Tooltip
                  title={updateNoteContext?.noteData?.pinned ? "取消置顶" : "置顶"}
                >
                  <IconButton
                    onClick={updateNoteContext?.onPinClick}
                    style={{ marginTop: "-14px", marginRight: "-14px" }}
                  >
                    {updateNoteContext?.noteData?.pinned ? (
                      <PushPinIcon className="fs-4" />
                    ) : (
                      <PushPinOutlinedIcon className="fs-4" />
                    )}
                  </IconButton>
                </Tooltip>
                )}
              </div>
            </div>

            <div className="input-group mb-3" ref={updateNoteContext?.noteRef}>
              {/* 文本内容始终显示 */}
              <textarea
                readOnly
                className="note-card-wrap__text"
                placeholder="写个笔记..."
                aria-label="写个笔记..."
                aria-describedby="basic-addon1"
                style={{
                  backgroundColor: `${updateNoteContext?.noteData?.color}`,
                  resize: "none",
                  overflow: "hidden",
                  maxHeight: "200px",
                  minHeight: "auto",
                  cursor: "default",
                  width: "100%",
                  marginBottom: updateNoteContext?.noteData?.listItems?.length > 0 ? "8px" : "0",
                }}
                value={updateNoteContext?.noteData?.content ?? ""}
              />
              {/* 待办事项列表 - 只显示未完成的 */}
              {updateNoteContext?.noteData?.listItems && updateNoteContext.noteData.listItems.filter(item => !item.done).length > 0 && (
                <div style={{ width: "100%" }}>
                  {updateNoteContext.noteData.listItems
                    .filter(item => !item.done)
                    .map((item, index) => {
                      const originalIndex = updateNoteContext.noteData.listItems.indexOf(item);
                      return (
                        <div
                          key={originalIndex}
                          className="note-card-wrap__list-item"
                        >
                          <Checkbox
                            checked={false}
                            size="small"
                            disabled={isArchived}
                            onChange={() => updateNoteContext?.onToggleListItemAndUpdate?.(originalIndex)}
                            sx={{
                              padding: "4px",
                              color: "#5f6368",
                              "&.Mui-checked": { color: "#5f6368" },
                              cursor: isArchived ? "default" : "pointer",
                            }}
                          />
                          <span>{item.content}</span>
                        </div>
                      );
                    })}
                </div>
              )}
            </div>

            <ImagePreview
              images={updateNoteContext?.noteData?.images || []}
              editable={false}
              color={updateNoteContext?.noteData?.color}
            />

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
            {updateNoteContext?.noteData?.labelSet?.length > 0 && (
              <div className="note-card-wrap__chips">
                {updateNoteContext?.noteData?.labelSet?.map((label) => {
                  return (
                    <DisplayLabel
                      key={label.id}
                      label={label}
                      onLabelRemoveClick={updateNoteContext?.onLabelRemoveClick}
                      readOnly={true}
                    />
                  );
                })}
              </div>
            )}

            {hasReminder && (
              <div className="note-card-wrap__reminder">
                <NotificationsActiveOutlinedIcon
                  style={{ fontSize: "16px", marginRight: "4px" }}
                />
                {formatReminderDate(hasReminder)}
              </div>
            )}

            <div
              className="note-card-wrap__actions"
              ref={updateNoteContext?.iconsRef}
            >
              {updateNoteContext?.activeMenu === SidebarMenus.Trash ? (
                <>
                  <div className="col-2">
                    <Tooltip title="恢复笔记">
                      <IconButton onClick={updateNoteContext?.onDeleteClick}>
                        <RestoreFromTrashIcon className="fs-6" />
                      </IconButton>
                    </Tooltip>
                  </div>
                  <div className="col-2">
                    <Tooltip title="永久删除">
                      <IconButton onClick={updateNoteContext?.onPermanentDeleteClick}>
                        <DeleteForeverOutlinedIcon className="fs-6" style={{ color: "#d32f2f" }} />
                      </IconButton>
                    </Tooltip>
                  </div>
                </>
              ) : isArchived ? (
                // 归档笔记只显示取消归档按钮
                <>
                  <div className="col-2">
                    <Tooltip title="取消归档">
                      <IconButton onClick={updateNoteContext?.onArchiveClick}>
                        <UnarchiveOutlinedIcon className="fs-6" />
                      </IconButton>
                    </Tooltip>
                  </div>
                </>
              ) : (
                <>
                  <div className="col-2">
                    <Tooltip title={hasReminder ? "编辑提醒" : "添加提醒"}>
                      <IconButton onClick={(e) => updateNoteContext?.onReminderClick(e)}>
                        {hasReminder ? (
                          <NotificationsActiveOutlinedIcon className="fs-6" style={{ color: "#1a73e8" }} />
                        ) : (
                          <NotificationAddOutlinedIcon className="fs-6" />
                        )}
                      </IconButton>
                    </Tooltip>
                  </div>
                  <div className="col-2">
                    <Tooltip title="添加图片">
                      <IconButton onClick={updateNoteContext?.onImageClick}>
                        <PermMediaOutlinedIcon className="fs-6" />
                      </IconButton>
                    </Tooltip>
                  </div>
                  <div className="col-2">
                    <Tooltip title="添加协作者">
                      <IconButton onClick={updateNoteContext?.onCollaboratorClick}>
                        <PersonAddOutlinedIcon className="fs-6" />
                      </IconButton>
                    </Tooltip>
                  </div>
                  <div className="col-2">
                    <Tooltip
                      title={
                        updateNoteContext?.activeMenu === SidebarMenus.Archive
                          ? "取消归档"
                          : "归档笔记"
                      }
                    >
                      <IconButton onClick={updateNoteContext?.onArchiveClick}>
                        {updateNoteContext?.activeMenu === SidebarMenus.Archive ? (
                          <UnarchiveOutlinedIcon className="fs-6" />
                        ) : (
                          <ArchiveOutlinedIcon className="fs-6" />
                        )}
                      </IconButton>
                    </Tooltip>
                  </div>
                  <div className="col-2 position-relative">
                    <Tooltip
                      open={!updateNoteContext?.isUpdateCardActive && !!updateNoteContext.isOpenColorTooltip}
                      onClose={updateNoteContext?.handleColorTooltipClose}
                      onOpen={updateNoteContext?.handleColorTooltipOpen}
                      title="更改颜色"
                    >
                      <IconButton 
                        ref={colorButtonRef} 
                        onClick={handleColorButtonClick}
                      >
                        <PaletteOutlinedIcon className="fs-6" />
                      </IconButton>
                    </Tooltip>
                  </div>
                  <div className="col-2">
                    <div className="dropdown">
                      <Tooltip
                        open={!!updateNoteContext.isOpenMoreTooltip && !showMoreMenu}
                        onClose={updateNoteContext?.handleMoreTooltipClose}
                        onOpen={updateNoteContext?.handleMoreTooltipOpen}
                        title="更多"
                      >
                        <IconButton
                          ref={moreButtonRef}
                          onClick={handleMoreButtonClick}
                        >
                          <MoreVertOutlinedIcon className="fs-6" />
                        </IconButton>
                      </Tooltip>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Fixed 定位的颜色选择弹窗 */}
      {showColorPalette && colorPalettePos && (
        <div
          className="color-palette-popup"
          style={{
            position: "fixed",
            top: `${colorPalettePos.top}px`,
            left: `${colorPalettePos.left}px`,
            width: "190px",
            zIndex: 9999,
            boxShadow: "0 8px 24px rgba(0, 0, 0, 0.15)",
            borderRadius: "12px",
            backgroundColor: "#fff",
            border: "1px solid #E8E8E8",
          }}
        >
          <div className="card-body align-items-center" style={{ padding: "12px" }}>
            <ColorPalette
              color={updateNoteContext?.noteData?.color}
              onChangeColor={(color) => {
                updateNoteContext?.changeColorClick(color);
                handleCloseColorPalette();
              }}
            />
          </div>
        </div>
      )}

      {/* Fixed 定位的更多菜单 */}
      {showMoreMenu && moreMenuPos && (
        <div
          className="more-menu-popup"
          style={{
            position: "fixed",
            top: `${moreMenuPos.top}px`,
            left: `${moreMenuPos.left}px`,
            minWidth: "160px",
            zIndex: 9999,
            boxShadow: "0 8px 24px rgba(0, 0, 0, 0.15)",
            borderRadius: "12px",
            backgroundColor: "#fff",
            border: "1px solid #E8E8E8",
            padding: "4px 0",
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <MenuItem onClick={() => { updateNoteContext.onDeleteClick(); handleCloseMoreMenu(); }} sx={{ fontSize: "14px", py: 1, px: 2 }}>
            <ListItemIcon sx={{ minWidth: 36 }}>
              {updateNoteContext?.noteData?.trashed ? (
                <RestoreFromTrashIcon sx={{ fontSize: 18 }} />
              ) : (
                <DeleteOutlinedIcon sx={{ fontSize: 18 }} />
              )}
            </ListItemIcon>
            <ListItemText>{updateNoteContext?.noteData?.trashed ? "恢复" : "删除"}</ListItemText>
          </MenuItem>
          {updateNoteContext?.noteData?.trashed && (
            <MenuItem onClick={() => { updateNoteContext.onPermanentDeleteClick(); handleCloseMoreMenu(); }} sx={{ fontSize: "14px", py: 1, px: 2 }}>
              <ListItemIcon sx={{ minWidth: 36 }}>
                <DeleteForeverOutlinedIcon sx={{ fontSize: 18, color: "#d32f2f" }} />
              </ListItemIcon>
              <ListItemText sx={{ color: "#d32f2f" }}>永久删除</ListItemText>
            </MenuItem>
          )}
          <MenuItem onClick={() => { updateNoteContext.handleAddLabel(); handleCloseMoreMenu(); }} sx={{ fontSize: "14px", py: 1, px: 2 }}>
            <ListItemIcon sx={{ minWidth: 36 }}>
              <AddLabelIcon
                style={{
                  width: 20,
                  height: 20,
                  marginLeft: "-2px",
                  marginTop: "2px",
                }}
              />
            </ListItemIcon>
            <ListItemText>添加标签</ListItemText>
          </MenuItem>
          <MenuItem onClick={() => { updateNoteContext.onCheckboxIconClick(); handleCloseMoreMenu(); }} sx={{ fontSize: "14px", py: 1, px: 2 }}>
            <ListItemIcon sx={{ minWidth: 36 }}>
              {updateNoteContext?.isListNote ? (
                <SubjectIcon sx={{ fontSize: 18 }} />
              ) : (
                <LibraryAddCheckOutlinedIcon sx={{ fontSize: 18 }} />
              )}
            </ListItemIcon>
            <ListItemText>{updateNoteContext?.isListNote ? "文本" : "添加列表"}</ListItemText>
          </MenuItem>
          <MenuItem onClick={() => { updateNoteContext.onCopyNote(); handleCloseMoreMenu(); }} sx={{ fontSize: "14px", py: 1, px: 2 }}>
            <ListItemIcon sx={{ minWidth: 36 }}>
              <ContentCopyIcon sx={{ fontSize: 18 }} />
            </ListItemIcon>
            <ListItemText>复制笔记</ListItemText>
          </MenuItem>
        </div>
      )}
    </>
  );
}

export default React.memo(NoteCard);
