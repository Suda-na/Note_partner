import ArchiveOutlinedIcon from "@mui/icons-material/ArchiveOutlined";
import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import RestoreFromTrashIcon from "@mui/icons-material/RestoreFromTrash";
import SubjectIcon from "@mui/icons-material/Subject";
import LibraryAddCheckOutlinedIcon from "@mui/icons-material/LibraryAddCheckOutlined";
import NotificationAddOutlinedIcon from "@mui/icons-material/NotificationAddOutlined";
import PaletteOutlinedIcon from "@mui/icons-material/PaletteOutlined";
import PermMediaOutlinedIcon from "@mui/icons-material/PermMediaOutlined";
import PersonAddOutlinedIcon from "@mui/icons-material/PersonAddOutlined";
import PushPinIcon from "@mui/icons-material/PushPin";
import PushPinOutlinedIcon from "@mui/icons-material/PushPinOutlined";
import { CircularProgress, IconButton, Tooltip } from "@mui/material";
import AddLabelIcon from "components/icons/AddLabelIcon";
import useModalNoteCard from "hooks/useModalNoteCard";
import React from "react";
import { SidebarMenus } from "utility/miscsUtils";
import ColorPalette from "../colorpalette/ColorPalette";
import ImagePreview from "../takenote/ImagePreview";
import DisplayCollaborator from "../shownotes/DisplayCollaborator";
import DisplayLabel from "../shownotes/LabelChip";
import ListItemContent from "../takenote/ListItemContent";

const NoteUpdateCard = () => {
  const {
    activeCard,
    updateNoteContext,
    changeActiveCard,
    noteRef,
    noteData,
    loggedInUserData,
    onModalPinClick,
    iconsRef,
    pinIconRef,
    isListNote,
    isUpdateCardActive,
    activeMenu,
    colorPaletteRef,
    handleColorTooltipClose,
    handleColorTooltipOpen,
    isOpenColorTooltip,
    isOpenMoreTooltip,
  } = useModalNoteCard();
  return (
    <form onSubmit={updateNoteContext?.handleNoteSubmit}>
      <div
        className="card "
        style={{
          height: "auto",
          backgroundColor: `${noteData?.color}`,
          width: "35rem",
        }}
      >
        <div className="card-body pb-2">
          <div className="d-flex flex-row">
            <div className="input-group mb-3 ">
              <input
                type="text"
                className="form-control border-0 p-0 m-0 title"
                name="title"
                placeholder="标题"
                aria-label="标题"
                aria-describedby="basic-addon1"
                style={{
                  backgroundColor: `${updateNoteContext?.noteData?.color}`,
                }}
                value={updateNoteContext?.noteData?.title}
                onChange={updateNoteContext?.handleChange}
              />
            </div>
            <div className="">
              {activeMenu !== SidebarMenus.Archive && (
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

          <div className="input-group mb-3">
            {!updateNoteContext?.isListNote ? (
              <textarea
                className="form-control border-0 p-0 m-0 content"
                name="content"
                placeholder="写个笔记..."
                aria-label="写个笔记..."
                aria-describedby="basic-addon1"
                style={{
                  backgroundColor: `${updateNoteContext?.noteData?.color}`,
                  resize: "none",
                  overflow: "hidden",
                  minHeight: "auto",
                }}
                value={updateNoteContext?.noteData?.content}
                onChange={updateNoteContext?.handleChange}
                id="content"
              />
            ) : (
              <ListItemContent
                listItems={updateNoteContext?.noteData?.listItems || []}
                color={updateNoteContext?.noteData?.color || "#fff"}
                onAddListItem={updateNoteContext?.onAddListItem}
                onRemoveListItem={updateNoteContext?.onRemoveListItem}
                onToggleListItem={updateNoteContext?.onToggleListItem}
                onChangeListItem={updateNoteContext?.onChangeListItem}
              />
            )}
          </div>
          <ImagePreview
            images={updateNoteContext?.noteData?.images || []}
            onRemove={updateNoteContext?.onImageRemove}
            editable={true}
            color={updateNoteContext?.noteData?.color}
          />
          {updateNoteContext?.imageUploading && (
            <div className="d-flex align-items-center mb-2">
              <CircularProgress size={16} style={{ marginRight: "8px" }} />
              <span style={{ fontSize: "12px", color: "#5f6368" }}>上传中...</span>
            </div>
          )}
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
          <div
            className="collapse"
            id="collapsePalette"
            ref={updateNoteContext?.colorPaletteRef}
          >
            <div
              className="card border-light z-1 position-absolute"
              style={{
                width: "190px",
                top: "95%",
                left: "30%",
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

          {updateNoteContext?.noteData?.updatedAt !== null && (
            <div
              className="d-flex justify-content-end"
              style={{ fontSize: "10px", color: "#212529" }}
            >
              <div className="column">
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
            <div className="col-1">
              <Tooltip title="添加提醒">
                <IconButton onClick={(e) => updateNoteContext?.onReminderClick(e)}>
                  <NotificationAddOutlinedIcon className="fs-6 " />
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
              <Tooltip title="归档笔记">
                <IconButton onClick={updateNoteContext?.onArchiveClick}>
                  <ArchiveOutlinedIcon className="fs-6" />
                </IconButton>
              </Tooltip>
            </div>
            <div className="col-1">
              <div
                data-bs-toggle="collapse"
                data-bs-target="#collapsePalette"
                aria-expanded="false"
                aria-controls="collapsePalette"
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
            <Tooltip
              title={
                updateNoteContext?.checkForChange() ? "保存笔记" : "关闭笔记"
              }
            >
              <button
                type={updateNoteContext?.checkForChange() ? "submit" : "button"}
                className="btn btn-sm fw-medium"
                onClick={
                  updateNoteContext?.checkForChange()
                    ? () => {}
                    : updateNoteContext?.handleNoteCardClose
                }
              >
                {updateNoteContext?.checkForChange() ? "保存" : "关闭"}
              </button>
            </Tooltip>
          </div>
        </div>
      </div>
    </form>
  );
};

export default NoteUpdateCard;
