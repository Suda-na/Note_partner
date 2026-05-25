import ArchiveOutlinedIcon from "@mui/icons-material/ArchiveOutlined";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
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
  MenuList,
  Modal,
  Tooltip,
} from "@mui/material";
import { DateTime } from "luxon";
import AddLabelIcon from "components/icons/AddLabelIcon";
import { useUpdateNote } from "contexts/hooks/useUpdateNote";
import React from "react";
import { SidebarMenus } from "utility/miscsUtils";
import "../../../scss/notecard.scss";
import ColorPalette from "../colorpalette/ColorPalette";
import ImagePreview from "../takenote/ImagePreview";
import NoteSkeletonLoader from "../loaders/NoteSkeletonLoader";
import DisplayCollaborator from "./DisplayCollaborator";
import DisplayLabel from "./LabelChip";
import ModalNoteCard from "./ModalNoteCard";

function NoteCard() {
  const updateNoteContext = useUpdateNote();

  const formatReminderDate = (reminder: string): string => {
    if (!reminder) return "";
    const date = DateTime.fromISO(reminder);
    const now = DateTime.now();

    if (date.hasSame(now, "day")) {
      return `今天 ${date.toFormat("HH:mm")}`;
    } else if (date.hasSame(now.plus({ days: 1 }), "day")) {
      return `明天 ${date.toFormat("HH:mm")}`;
    } else {
      return date.toFormat("MMM dd, HH:mm");
    }
  };

  const hasReminder = updateNoteContext?.noteData?.reminder;

  return (
    <>
      {updateNoteContext?.loading ? (
        <NoteSkeletonLoader />
      ) : (
        <div
          className="card "
          style={{
            maxHeight: "53rem",
            backgroundColor: `${updateNoteContext?.noteData.color}`,
            width: "15.625rem",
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
            <div className="d-flex flex-row">
              <div className="input-group mb-3">
                <input
                  type="text"
                  readOnly
                  className="form-control border-0 p-0 m-0 title"
                  aria-label="Title"
                  aria-describedby="basic-addon1"
                  style={{
                    backgroundColor: `${updateNoteContext?.noteData?.color}`,
                    cursor: "default",
                  }}
                  value={updateNoteContext?.noteData?.title}
                />
              </div>
              <div ref={updateNoteContext?.pinIconRef}>
                {updateNoteContext?.activeMenu !== SidebarMenus.Archive && (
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
              {updateNoteContext?.noteData?.listItems?.length > 0 ? (
                <div style={{ width: "100%" }}>
                  {updateNoteContext.noteData.listItems.map((item, index) => (
                    <div
                      key={index}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        marginBottom: "2px",
                      }}
                    >
                      <Checkbox
                        checked={item.done}
                        size="small"
                        disabled
                        sx={{
                          padding: "4px",
                          color: "#5f6368",
                          "&.Mui-checked": { color: "#5f6368" },
                        }}
                      />
                      <span
                        style={{
                          fontSize: "14px",
                          textDecoration: item.done ? "line-through" : "none",
                          color: item.done ? "#9aa0a6" : "#202124",
                          marginLeft: "4px",
                        }}
                      >
                        {item.content}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <textarea
                  readOnly
                  className="form-control border-0 p-0 m-0 content"
                  placeholder="写个笔记..."
                  aria-label="写个笔记..."
                  aria-describedby="basic-addon1"
                  style={{
                    backgroundColor: `${updateNoteContext?.noteData?.color}`,
                    resize: "none",
                    overflow: "hidden",
                    minHeight: "auto",
                    cursor: "default",
                  }}
                  value={updateNoteContext?.noteData?.content}
                />
              )}
            </div>

            <ImagePreview
              images={updateNoteContext?.noteData?.images || []}
              editable={false}
              color={updateNoteContext?.noteData?.color}
            />

            <div
              className="d-flex column flex-wrap"
              style={{ marginLeft: "-10px", marginBottom: "3px" }}
            >
              {updateNoteContext?.noteData?.collaboratorList?.map(
                (collaborator) => {
                  return (
                    <DisplayCollaborator
                      key={collaborator.email}
                      collaborator={collaborator}
                      onCollabClick={updateNoteContext?.onCollaboratorClick}
                    />
                  );
                }
              )}
            </div>
            <div
              className="d-flex column flex-wrap"
              style={{ marginLeft: "-10px" }}
            >
              {updateNoteContext?.noteData?.labelSet?.map((label) => {
                return (
                  <DisplayLabel
                    key={label.labelName}
                    label={label}
                    onLabelRemoveClick={updateNoteContext?.onLabelRemoveClick}
                  />
                );
              })}
            </div>

            {hasReminder && (
              <div
                className="d-flex align-items-center mt-2"
                style={{
                  marginLeft: "-10px",
                  padding: "4px 8px",
                  backgroundColor: "rgba(0, 0, 0, 0.04)",
                  borderRadius: "4px",
                  fontSize: "12px",
                  color: "#5f6368",
                }}
              >
                <NotificationsActiveOutlinedIcon
                  style={{ fontSize: "16px", marginRight: "4px" }}
                />
                {formatReminderDate(hasReminder)}
              </div>
            )}

            <div
              className="collapse"
              id="collapseColorPalette"
              ref={updateNoteContext?.colorPaletteRef}
            >
              <div
                className="card border-light z-1 position-absolute"
                style={{
                  width: "190px",
                  top: "95%",
                  left: "20%",
                  zIndex: "10",
                  boxShadow: "5px 5px 10px rgba(0, 0, 0, 0.3)",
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

            <div
              className="row note-card-icon"
              ref={updateNoteContext?.iconsRef}
            >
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
                  open={!!updateNoteContext.isOpenColorTooltip}
                  onClose={updateNoteContext?.handleColorTooltipClose}
                  onOpen={updateNoteContext?.handleColorTooltipOpen}
                  title="更改颜色"
                >
                  <IconButton onClick={updateNoteContext?.toggleColorPalette}>
                    <PaletteOutlinedIcon className="fs-6" />
                  </IconButton>
                </Tooltip>
              </div>
              <div className="col-2">
                <div className="dropdown">
                  <Tooltip
                    open={!!updateNoteContext.isOpenMoreTooltip}
                    onClose={updateNoteContext?.handleMoreTooltipClose}
                    onOpen={updateNoteContext?.handleMoreTooltipOpen}
                    title="更多"
                  >
                    <IconButton
                      onClick={updateNoteContext?.onMoreClick}
                      data-bs-toggle="dropdown"
                      aria-expanded="false"
                    >
                      <MoreVertOutlinedIcon className="fs-6" />
                    </IconButton>
                  </Tooltip>
                  <MenuList className="dropdown-menu">
                    <MenuItem onClick={updateNoteContext.onDeleteClick}>
                      <ListItemIcon>
                        {updateNoteContext?.noteData?.trashed ? (
                          <RestoreFromTrashIcon className="fs-6" />
                        ) : (
                          <DeleteOutlinedIcon className="fs-6" />
                        )}
                      </ListItemIcon>
                      <ListItemText>{updateNoteContext?.noteData?.trashed ? "恢复" : "删除"}</ListItemText>
                    </MenuItem>
                    <MenuItem onClick={updateNoteContext.handleAddLabel}>
                      <ListItemIcon>
                        <AddLabelIcon
                          style={{
                            position: "relative",
                            display: "inline-block",
                            width: "20px",
                            height: "20px",
                            marginLeft: "-2px",
                            marginTop: "2px",
                          }}
                        />
                      </ListItemIcon>

                      <ListItemText>添加标签</ListItemText>
                    </MenuItem>
                    <MenuItem onClick={updateNoteContext.onCheckboxIconClick}>
                      <ListItemIcon>
                        {updateNoteContext?.isListNote ? (
                          <SubjectIcon className="fs-6" />
                        ) : (
                          <LibraryAddCheckOutlinedIcon className="fs-6" />
                        )}
                      </ListItemIcon>
                      <ListItemText>{updateNoteContext?.isListNote ? "文本" : "添加列表"}</ListItemText>
                    </MenuItem>
                    <MenuItem>
                      <ListItemIcon>
                        <ContentCopyIcon className="fs-6" />
                      </ListItemIcon>
                      <ListItemText>复制笔记</ListItemText>
                    </MenuItem>
                  </MenuList>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default React.memo(NoteCard);
