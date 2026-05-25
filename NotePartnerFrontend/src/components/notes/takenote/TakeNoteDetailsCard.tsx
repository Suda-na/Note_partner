import AccountCircleRoundedIcon from "@mui/icons-material/AccountCircleRounded";
import ArchiveOutlinedIcon from "@mui/icons-material/ArchiveOutlined";
import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import LabelImportantTwoToneIcon from "@mui/icons-material/LabelImportantTwoTone";
import LibraryAddCheckOutlinedIcon from "@mui/icons-material/LibraryAddCheckOutlined";
import SubjectIcon from "@mui/icons-material/Subject";
import NotificationAddOutlinedIcon from "@mui/icons-material/NotificationAddOutlined";
import PaletteOutlinedIcon from "@mui/icons-material/PaletteOutlined";
import PermMediaOutlinedIcon from "@mui/icons-material/PermMediaOutlined";
import PersonAddOutlinedIcon from "@mui/icons-material/PersonAddOutlined";
import PushPinIcon from "@mui/icons-material/PushPin";
import PushPinOutlinedIcon from "@mui/icons-material/PushPinOutlined";
import { Chip, CircularProgress, IconButton, Tooltip } from "@mui/material";
import AddLabelIcon from "components/icons/AddLabelIcon";
import useTakeNoteDetails from "hooks/useTakeNoteDetails";
import { TakeNoteDetailsPropsType } from "notetypes";
import React from "react";
import ColorPalette from "../colorpalette/ColorPalette";
import ImagePreview from "./ImagePreview";
import ListItemContent from "./ListItemContent";

const TakeNoteDetailsCard = ({
  toggleTakeNoteActive,
  changeActiveCard,
}: TakeNoteDetailsPropsType) => {
  const {
    labelArray,
    colorPaletteRef,
    takeNoteDetailsRef,
    toggleColorPalette,
    onCheckboxIconClick,
    onDeleteIconClick,
    onLabelAddIconClick,
    onReminderIconClick,
    onImageIconClick,
    onCollaboratorIconClick,
    onArchiveClick,
    onPinClick,
    handleNoteSubmit,
    textareaRef,
    handleContentChange,
    createNoteContext,
    collaboratorArray,
    isOpenColorTooltip,
    handleColorTooltipClose,
    handleColorTooltipOpen,
  } = useTakeNoteDetails({ toggleTakeNoteActive, changeActiveCard });

  return (
    <form onSubmit={handleNoteSubmit}>
      <div
        className="card "
        style={{
          height: "auto",
          backgroundColor: `${createNoteContext.noteData?.color}`,
          width: "35rem",
        }}
        ref={takeNoteDetailsRef}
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
                  backgroundColor: `${createNoteContext.noteData?.color}`,
                }}
                value={createNoteContext.noteData?.title}
                onChange={createNoteContext.handleChange}
              />
            </div>
            <div className="">
              <Tooltip
                title={createNoteContext.noteData?.pinned ? "取消置顶" : "置顶"}
              >
                <IconButton onClick={onPinClick}>
                  {createNoteContext.noteData?.pinned ? (
                    <PushPinIcon className="fs-4 " />
                  ) : (
                    <PushPinOutlinedIcon className="fs-4 " />
                  )}{" "}
                </IconButton>
              </Tooltip>
            </div>
          </div>

          <div className="input-group mb-3">
            {!createNoteContext.isListNote ? (
              <textarea
                className="form-control border-0 p-0 m-0 content"
                name="content"
                placeholder="写个笔记..."
                aria-label="写个笔记..."
                aria-describedby="basic-addon1"
                style={{
                  backgroundColor: `${createNoteContext.noteData?.color}`,
                  resize: "none",
                  overflow: "hidden",
                  minHeight: "auto",
                }}
                value={createNoteContext.noteData?.content}
                onChange={handleContentChange}
                id="content"
                ref={textareaRef}
              />
            ) : (
              <ListItemContent
                listItems={createNoteContext.noteData?.listItems || []}
                color={createNoteContext.noteData?.color || "#fff"}
                onAddListItem={createNoteContext.onAddListItem}
                onRemoveListItem={createNoteContext.onRemoveListItem}
                onToggleListItem={createNoteContext.onToggleListItem}
                onChangeListItem={createNoteContext.onChangeListItem}
              />
            )}
          </div>
          <ImagePreview
            images={createNoteContext.noteData?.images || []}
            onRemove={createNoteContext.onImageRemove}
            editable={true}
            color={createNoteContext.noteData?.color}
          />
          {createNoteContext.imageUploading && (
            <div className="d-flex align-items-center mb-2">
              <CircularProgress size={16} style={{ marginRight: "8px" }} />
              <span style={{ fontSize: "12px", color: "#5f6368" }}>上传中...</span>
            </div>
          )}
          <div className="d-flex">
            {collaboratorArray?.map((collaborator) => {
              return (
                <Tooltip
                  title={
                    <span>
                      {collaborator?.name}
                      <br />
                      {collaborator?.email}
                    </span>
                  }
                  key={collaborator.email}
                >
                  <IconButton onClick={onCollaboratorIconClick}>
                    <AccountCircleRoundedIcon
                      className="col-2 fs-1 "
                      style={{ color: "gray" }}
                    />
                  </IconButton>
                </Tooltip>
              );
            })}
          </div>
          <div className="d-flex column flex-wrap">
            {labelArray.map((label) => {
              return (
                <Chip
                  icon={
                    <LabelImportantTwoToneIcon
                      style={{
                        color: label.important ? "#ffc61a" : "",
                      }}
                      fontSize="small"
                    />
                  }
                  label={label.labelName}
                  sx={{
                    marginLeft: "4px",
                    marginBottom: "4px",
                  }}
                  key={label.labelName}
                />
              );
            })}
          </div>

          <div className="collapse" id="collapsePalette" ref={colorPaletteRef}>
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
                  color={createNoteContext.noteData?.color}
                  onChangeColor={createNoteContext.changeColorClick}
                />
              </div>
            </div>
          </div>

          <div className="d-flex flex-row justify-content-between mt-1">
            <div className="col-1">
              <Tooltip title="添加提醒">
                <IconButton onClick={(e) => onReminderIconClick(e)}>
                  <NotificationAddOutlinedIcon className="fs-6 " />
                </IconButton>
              </Tooltip>
            </div>
            <div className="col-1">
              <Tooltip title="添加图片">
                <IconButton onClick={onImageIconClick}>
                  <PermMediaOutlinedIcon className="fs-6" />
                </IconButton>
              </Tooltip>
            </div>
            <div className="col-1">
              <Tooltip title="添加协作者">
                <IconButton onClick={onCollaboratorIconClick}>
                  <PersonAddOutlinedIcon className="fs-6" />
                </IconButton>
              </Tooltip>
            </div>
            <div className="col-1">
              <Tooltip title="归档笔记">
                <IconButton onClick={(event) => onArchiveClick(event)}>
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
                  open={isOpenColorTooltip}
                  onClose={handleColorTooltipClose}
                  onOpen={handleColorTooltipOpen}
                  title="更改颜色"
                >
                  <IconButton onClick={toggleColorPalette}>
                    <PaletteOutlinedIcon className="fs-6" />
                  </IconButton>
                </Tooltip>
              </div>
            </div>

            <div className="col-1">
              <Tooltip title="删除笔记">
                <IconButton onClick={onDeleteIconClick}>
                  <DeleteOutlinedIcon className="fs-6" />
                </IconButton>
              </Tooltip>
            </div>
            <div className="col-1">
              <Tooltip title="添加标签">
                <IconButton onClick={onLabelAddIconClick}>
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
              <Tooltip title={createNoteContext.isListNote ? "文本" : "添加列表"}>
                <IconButton onClick={onCheckboxIconClick}>
                  {createNoteContext.isListNote ? (
                    <SubjectIcon className="fs-6" />
                  ) : (
                    <LibraryAddCheckOutlinedIcon className="fs-6" />
                  )}
                </IconButton>
              </Tooltip>
            </div>
            <Tooltip title="保存笔记">
              <button type="submit" className="btn btn-sm fw-medium">
                保存
              </button>
            </Tooltip>
          </div>
        </div>
      </div>
    </form>
  );
};

export default TakeNoteDetailsCard;
