import ArchiveOutlinedIcon from "@mui/icons-material/ArchiveOutlined";
import LabelImportantTwoToneIcon from "@mui/icons-material/LabelImportantTwoTone";
import LibraryAddCheckOutlinedIcon from "@mui/icons-material/LibraryAddCheckOutlined";
import SubjectIcon from "@mui/icons-material/Subject";
import NotificationAddOutlinedIcon from "@mui/icons-material/NotificationAddOutlined";
import NotificationsActiveOutlinedIcon from "@mui/icons-material/NotificationsActiveOutlined";
import PaletteOutlinedIcon from "@mui/icons-material/PaletteOutlined";
import PermMediaOutlinedIcon from "@mui/icons-material/PermMediaOutlined";
import PersonAddOutlinedIcon from "@mui/icons-material/PersonAddOutlined";
import PushPinIcon from "@mui/icons-material/PushPin";
import PushPinOutlinedIcon from "@mui/icons-material/PushPinOutlined";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import { Avatar, Chip, CircularProgress, IconButton, Tooltip } from "@mui/material";
import { DateTime } from "luxon";
import AddLabelIcon from "components/icons/AddLabelIcon";
import TemplateSelector from "components/templates/TemplateSelector";
import { NoteTemplate } from "api/templateApi";
import useTakeNoteDetails from "hooks/useTakeNoteDetails";
import { TakeNoteDetailsPropsType } from "notetypes";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import FolderSelector from "../FolderSelector";
import ColorPalette from "../colorpalette/ColorPalette";
import ImagePreview from "./ImagePreview";
import ListItemContent from "./ListItemContent";
import AISummary from "../../ai/AISummary";
import AIWritingAssistant from "../../ai/AIWritingAssistant";
import AITagRecommend from "../../ai/AITagRecommend";
import { getAvatarUrl } from "api/serviceUtils";

const TakeNoteDetailsCard = ({
  toggleTakeNoteActive,
  changeActiveCard,
}: TakeNoteDetailsPropsType) => {
  const location = useLocation();
  // 模板对话框 ref，用于在"点击外部自动保存"逻辑中排除模板对话框内的点击
  const templateDialogRef = useRef<HTMLDivElement>(null);

  const {
    labelArray,
    colorPaletteRef,
    takeNoteDetailsRef,
    onCheckboxIconClick,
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
  } = useTakeNoteDetails({ toggleTakeNoteActive, changeActiveCard }, templateDialogRef);

  // 设置笔记内容的辅助函数
  const setNoteContent = (content: string) => {
    if (createNoteContext.handleChange) {
      createNoteContext.handleChange({
        target: { name: "content", value: content },
      } as React.ChangeEvent<HTMLInputElement>);
    }
  };

  // AI标签选择：新建笔记时添加标签到本地状态
  const handleAITagSelect = (tag: string) => {
    const existingLabels = labelArray || [];
    if (existingLabels.find(l => l.labelName === tag)) {
      return; // 已有该标签，不重复添加
    }
    // 通过 handleChange 更新 labelSet
    if (createNoteContext.handleChange) {
      const newLabelSet = [
        ...(createNoteContext.noteData?.labelSet || []),
        { labelName: tag, important: false, color: '', createdAt: null, updatedAt: null },
      ];
      createNoteContext.handleChange({
        target: { name: "labelSet", value: newLabelSet },
      } as any);
    }
  };

  const noteColor = createNoteContext.noteData?.color || "#ffffff";
  const reminder = createNoteContext.noteData?.reminder;
  const hasReminder = !!reminder;

  // 模板选择器状态
  const [templateSelectorOpen, setTemplateSelectorOpen] = useState(false);

  const handleTemplateSelect = (template: NoteTemplate) => {
    // 使用模板内容填充笔记
    if (createNoteContext.handleChange) {
      // 创建模拟事件来更新标题和内容
      const titleEvent = {
        target: { name: "title", value: template.name },
      } as React.ChangeEvent<HTMLInputElement>;
      createNoteContext.handleChange(titleEvent);

      const contentEvent = {
        target: { name: "content", value: template.content },
      } as React.ChangeEvent<HTMLTextAreaElement>;
      createNoteContext.handleChange(contentEvent);
    }
  };

  const formatReminderDisplay = (dateStr: string): string => {
    const dt = DateTime.fromISO(dateStr);
    if (!dt.isValid) return dateStr;
    const now = DateTime.now();
    if (dt.hasSame(now, "day")) return `今天 ${dt.toFormat("HH:mm")}`;
    if (dt.hasSame(now.plus({ days: 1 }), "day")) return `明天 ${dt.toFormat("HH:mm")}`;
    return dt.toFormat("M月d日 HH:mm");
  };

  const colorBtnRef = useRef<HTMLButtonElement>(null);
  const [palettePos, setPalettePos] = useState<{ top: number; left: number } | null>(null);

  // 若当前在 /folder/:folderId 路由，自动携带 folderId
  useEffect(() => {
    const match = location.pathname.match(/^\/folder\/(\d+)$/);
    const folderId = match ? Number(match[1]) : undefined;
    if (createNoteContext.handleChange) {
      createNoteContext.handleChange({
        target: { name: "folderId", value: folderId ?? null },
      } as any);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname]);

  // 颜色选择器弹窗（fixed 定位，基于按钮坐标，避免被 overflow:hidden 裁剪）
  const isPaletteOpen = palettePos !== null;

  const handleToggleColorPalette = () => {
    if (!isPaletteOpen && colorBtnRef.current) {
      const rect = colorBtnRef.current.getBoundingClientRect();
      setPalettePos({ top: rect.top, left: rect.left + rect.width / 2 });
    } else {
      setPalettePos(null);
    }
  };

  // 点击弹窗外关闭
  useEffect(() => {
    if (!isPaletteOpen) return;
    const handleClick = (e: MouseEvent) => {
      const paletteEl = colorPaletteRef.current;
      if (paletteEl && !paletteEl.contains(e.target as Node) && !colorBtnRef.current?.contains(e.target as Node)) {
        setPalettePos(null);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [isPaletteOpen, colorPaletteRef]);

  // 关闭按钮：直接关闭，不保存
  const handleCloseClick = useCallback(() => {
    toggleTakeNoteActive();
  }, [toggleTakeNoteActive]);

  // Esc 快捷键：关闭
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handleCloseClick();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [handleCloseClick]);

  return (
    <form onSubmit={handleNoteSubmit}>
      <div
        className="note-details-card"
        style={{
          backgroundColor: noteColor,
          width: "min(35rem, calc(100vw - 2rem))",
          maxHeight: "90vh",
          overflow: "hidden",
        }}
        ref={takeNoteDetailsRef}
      >
        {/* 标题区域 */}
        <div className="note-header" style={{ flexShrink: 0 }}>
          <input
            type="text"
            className="note-title-input"
            name="title"
            placeholder="标题"
            maxLength={500}
            style={{ backgroundColor: noteColor }}
            value={createNoteContext.noteData?.title ?? ""}
            onChange={createNoteContext.handleChange}
          />
          <Tooltip
            title={createNoteContext.noteData?.pinned ? "取消置顶" : "置顶"}
          >
            <IconButton
              className="note-pin-btn"
              onClick={onPinClick}
              size="small"
            >
              {createNoteContext.noteData?.pinned ? (
                <PushPinIcon />
              ) : (
                <PushPinOutlinedIcon />
              )}
            </IconButton>
          </Tooltip>
        </div>

        {/* 可滚动内容区域 */}
        <div style={{ flex: 1, overflowY: "auto", minHeight: 0 }}>

        {/* 内容区域 */}
        <div className="note-content" style={{ display: "flex", flexDirection: "column" }}>
          <textarea
            className="note-textarea"
            name="content"
            placeholder="写个笔记..."
            style={{
              backgroundColor: noteColor,
              width: "100%",
              marginBottom: createNoteContext.noteData?.listItems?.length > 0 ? "8px" : "0",
            }}
            value={createNoteContext.noteData?.content ?? ""}
            onChange={handleContentChange}
            id="content"
            ref={textareaRef}
          />
          {createNoteContext.noteData?.listItems && createNoteContext.noteData.listItems.length > 0 && (
            <ListItemContent
              listItems={createNoteContext.noteData.listItems}
              color={noteColor}
              onAddListItem={createNoteContext.onAddListItem}
              onRemoveListItem={createNoteContext.onRemoveListItem}
              onToggleListItem={createNoteContext.onToggleListItem}
              onChangeListItem={createNoteContext.onChangeListItem}
            />
          )}
        </div>

        {/* 图片预览 */}
        <ImagePreview
          images={createNoteContext.noteData?.images || []}
          onRemove={createNoteContext.onImageRemove}
          editable={true}
          color={noteColor}
        />

        {/* 上传状态 */}
        {createNoteContext.imageUploading && (
          <div className="note-upload-status">
            <CircularProgress size={16} />
            <span>上传中...</span>
          </div>
        )}

        {/* 错误提示 */}
        {createNoteContext.imageError && (
          <div className="note-error">{createNoteContext.imageError}</div>
        )}

        {/* 协作者 */}
        {collaboratorArray && collaboratorArray.length > 0 && (
          <div className="note-collaborators">
            {collaboratorArray.map((collaborator) => (
              <Tooltip
                key={collaborator.id}
                title={
                  <>
                    {collaborator?.name}
                    <br />
                    {collaborator?.email}
                  </>
                }
              >
                <IconButton onClick={onCollaboratorIconClick} size="small">
                  <Avatar
                    src={getAvatarUrl(collaborator?.profilePicture)}
                    className="note-collaborator-avatar"
                    sx={{
                      width: 24,
                      height: 24,
                      bgcolor: "#757575",
                      fontSize: "0.75rem",
                      fontWeight: 600,
                    }}
                  >
                    {collaborator?.name?.charAt(0)?.toUpperCase() || "?"}
                  </Avatar>
                </IconButton>
              </Tooltip>
            ))}
          </div>
        )}

        {/* 标签 */}
        {labelArray.length > 0 && (
          <div className="note-labels">
            {labelArray.map((label) => (
              <Chip
                key={label.id}
                icon={<LabelImportantTwoToneIcon fontSize="small" />}
                label={label.labelName}
                size="small"
                sx={{
                  marginLeft: "4px",
                  marginBottom: "4px",
                  "& .MuiChip-icon": {
                    color: label.important ? "#ffc61a" : undefined,
                  },
                }}
              />
            ))}
          </div>
        )}

        {/* AI功能组件 */}
        <div style={{ marginTop: '12px' }}>
          <AISummary
            content={createNoteContext.noteData?.content ?? ''}
            onApply={(summary) => setNoteContent(`## 摘要\n${summary}\n\n---\n\n${createNoteContext.noteData?.content ?? ''}`)}
          />
          <AIWritingAssistant
            content={createNoteContext.noteData?.content ?? ''}
            onApply={(result) => setNoteContent(result)}
          />
          <AITagRecommend
            content={createNoteContext.noteData?.content ?? ''}
            existingLabels={labelArray.map(l => l.labelName)}
            onTagSelect={handleAITagSelect}
          />
        </div>

        {/* 颜色选择器弹窗（fixed 定位，独立 z-index） */}
        {isPaletteOpen && (
          <div
            className="note-color-palette-fixed"
            style={{ top: `${palettePos.top}px`, left: `${palettePos.left}px` }}
            ref={colorPaletteRef}
          >
            <div className="note-palette-container">
              <ColorPalette
                color={noteColor}
                onChangeColor={createNoteContext.changeColorClick}
              />
            </div>
          </div>
        )}

        {/* 模板选择器 */}
        <TemplateSelector
          open={templateSelectorOpen}
          onClose={() => setTemplateSelectorOpen(false)}
          onSelect={handleTemplateSelect}
          contentRef={templateDialogRef}
        />

        </div>

        {/* 底部工具栏 */}
        <div className="note-toolbar" style={{ flexShrink: 0 }}>
          <div className="note-toolbar-left">
            <Tooltip title="从模板创建">
              <IconButton type="button" size="small" onClick={() => setTemplateSelectorOpen(true)}>
                <DescriptionOutlinedIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            <Tooltip title={hasReminder && reminder ? formatReminderDisplay(reminder) : "添加提醒"}>
              <IconButton type="button" size="small" onClick={(e) => onReminderIconClick(e)}>
                {hasReminder ? (
                  <NotificationsActiveOutlinedIcon fontSize="small" sx={{ color: "#1976d2" }} />
                ) : (
                  <NotificationAddOutlinedIcon fontSize="small" />
                )}
              </IconButton>
            </Tooltip>
            <Tooltip title="添加图片">
              <IconButton type="button" size="small" onClick={onImageIconClick}>
                <PermMediaOutlinedIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            <Tooltip title="添加协作者">
              <IconButton type="button" size="small" onClick={onCollaboratorIconClick}>
                <PersonAddOutlinedIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            <Tooltip title="归档笔记">
              <IconButton type="button" size="small" onClick={(event) => onArchiveClick(event)}>
                <ArchiveOutlinedIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            <Tooltip title="更改颜色">
              <IconButton type="button" size="small" ref={colorBtnRef} onClick={handleToggleColorPalette}>
                <PaletteOutlinedIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            <FolderSelector
              currentFolderId={createNoteContext.noteData?.folderId}
              onSelect={(folderId) => {
                if (createNoteContext.handleChange) {
                  createNoteContext.handleChange({
                    target: { name: "folderId", value: folderId ?? null },
                  } as any);
                }
              }}
              tooltip="选择目录"
            />
          </div>

          <div className="note-toolbar-right">
            <Tooltip title="添加标签">
              <IconButton type="button" size="small" onClick={onLabelAddIconClick}>
                <AddLabelIcon />
              </IconButton>
            </Tooltip>
            <Tooltip title={createNoteContext.isListNote ? "文本模式" : "列表模式"}>
              <IconButton type="button" size="small" onClick={onCheckboxIconClick}>
                {createNoteContext.isListNote ? (
                  <SubjectIcon fontSize="small" />
                ) : (
                  <LibraryAddCheckOutlinedIcon fontSize="small" />
                )}
              </IconButton>
            </Tooltip>
            <button type="submit" className="note-save-btn">保存</button>
            <button
              type="button"
              className="note-close-btn"
              onClick={handleCloseClick}
            >
              <CloseRoundedIcon fontSize="small" />
              关闭
            </button>
          </div>
        </div>
      </div>
    </form>
  );
};

export default TakeNoteDetailsCard;
