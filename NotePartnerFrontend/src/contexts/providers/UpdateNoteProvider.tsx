import NoteDataContext from "contexts/NoteDataContext";
import NoteActionsContext from "contexts/NoteActionsContext";
import NoteUIContext from "contexts/NoteUIContext";
import UpdateNoteContext from "contexts/UpdateNoteContext";
import { UpdateNoteContextProps, UpdateNoteContextType } from "global";
import useNoteCard from "hooks/useNoteCard";
import React, { useMemo } from "react";
import ReminderPicker from "../../components/notes/reminder/ReminderPicker";

const UpdateNoteProvider = ({
  children,
  noteCardValues,
}: UpdateNoteContextProps) => {
  const {
    activeCard,
    loading,
    changeActiveCard,
    noteRef,
    onLabelRemoveClick,
    noteData,
    loggedInUserData,
    onModalPinClick,
    iconsRef,
    pinIconRef,
    onCheckboxIconClick,
    isListNote,
    onAddListItem,
    onRemoveListItem,
    onToggleListItem,
    onChangeListItem,
    onLabelAddIconClick,
    handleChange,
    handleNoteSubmit,
    isUpdateCardActive,
    handleNoteCardClose,
    activeMenu,
    changeColorClick,
    onDeleteClick,
    onPermanentDeleteClick,
    colorPaletteRef,
    onPinClick,
    onCollaboratorClick,
    onReminderClick,
    reminderAnchorEl,
    handleReminderClose,
    handleReminderSelect,
    onArchiveClick,
    onMoreClick,
    onImageClick,
    toggleColorPalette,
    handleColorTooltipClose,
    handleColorTooltipOpen,
    handleMoreTooltipClose,
    handleMoreTooltipOpen,
    isOpenColorTooltip,
    isOpenMoreTooltip,
    checkForChange,
    getEditedDate,
    handleAddLabel,
    imageInputRef,
    onImageAddClick,
    onImageChange,
    onImageRemove,
    imageUploading,
    imageError,
    fetchError,
    isArchived,
    onCopyNote,
    copySuccess,
    setCopySuccess,
  } = useNoteCard({ noteCardValues });

  // 数据 Context：仅包含状态值，数据变化时触发消费者重渲染
  const noteDataContextValue = useMemo(
    () => ({
      loading,
      activeCard,
      isUpdateCardActive,
      noteData,
      isArchived,
      loggedInUserData,
      isListNote,
      activeMenu,
      reminderAnchorEl,
      isOpenColorTooltip,
      isOpenMoreTooltip,
      imageUploading,
      imageError,
      fetchError,
      copySuccess,
    }),
    [
      loading,
      activeCard,
      isUpdateCardActive,
      noteData,
      isArchived,
      loggedInUserData,
      isListNote,
      activeMenu,
      reminderAnchorEl,
      isOpenColorTooltip,
      isOpenMoreTooltip,
      imageUploading,
      imageError,
      fetchError,
      copySuccess,
    ]
  );

  // 操作 Context：回调函数用 useCallback 包裹，依赖稳定
  const noteActionsContextValue = useMemo(
    () => ({
      changeActiveCard,
      onModalPinClick,
      onLabelRemoveClick,
      handleChange,
      handleNoteSubmit,
      onLabelAddIconClick,
      onCheckboxIconClick,
      onAddListItem,
      onRemoveListItem,
      onToggleListItem,
      onChangeListItem,
      changeColorClick,
      onDeleteClick,
      onPermanentDeleteClick,
      onPinClick,
      onCollaboratorClick,
      onReminderClick,
      handleReminderClose,
      handleReminderSelect,
      onArchiveClick,
      onMoreClick,
      onImageClick,
      handleNoteCardClose,
      toggleColorPalette,
      handleColorTooltipClose,
      handleColorTooltipOpen,
      handleMoreTooltipClose,
      handleMoreTooltipOpen,
      checkForChange,
      getEditedDate,
      handleAddLabel,
      onImageAddClick,
      onImageChange,
      onImageRemove,
      onCopyNote,
      setCopySuccess,
    }),
    [
      changeActiveCard,
      onModalPinClick,
      onLabelRemoveClick,
      handleChange,
      handleNoteSubmit,
      onLabelAddIconClick,
      onCheckboxIconClick,
      onAddListItem,
      onRemoveListItem,
      onToggleListItem,
      onChangeListItem,
      changeColorClick,
      onDeleteClick,
      onPermanentDeleteClick,
      onPinClick,
      onCollaboratorClick,
      onReminderClick,
      handleReminderClose,
      handleReminderSelect,
      onArchiveClick,
      onMoreClick,
      onImageClick,
      handleNoteCardClose,
      toggleColorPalette,
      handleColorTooltipClose,
      handleColorTooltipOpen,
      handleMoreTooltipClose,
      handleMoreTooltipOpen,
      checkForChange,
      getEditedDate,
      handleAddLabel,
      onImageAddClick,
      onImageChange,
      onImageRemove,
      onCopyNote,
      setCopySuccess,
    ]
  );

  // UI Context：ref 对象在组件生命周期内稳定
  const noteUIContextValue = useMemo(
    () => ({
      noteRef,
      pinIconRef,
      iconsRef,
      colorPaletteRef,
      imageInputRef,
    }),
    [noteRef, pinIconRef, iconsRef, colorPaletteRef, imageInputRef]
  );

  // 向后兼容：合并所有子 Context，供 useUpdateNote() 消费
  const updateNoteContextValue = useMemo<UpdateNoteContextType>(
    () => ({
      ...noteDataContextValue,
      ...noteActionsContextValue,
      ...noteUIContextValue,
    }),
    [noteDataContextValue, noteActionsContextValue, noteUIContextValue]
  );

  return (
    <UpdateNoteContext.Provider value={updateNoteContextValue}>
      <NoteDataContext.Provider value={noteDataContextValue}>
        <NoteActionsContext.Provider value={noteActionsContextValue}>
          <NoteUIContext.Provider value={noteUIContextValue}>
            <input
              type="file"
              ref={imageInputRef}
              style={{ display: "none" }}
              accept="image/*"
              multiple
              onChange={onImageChange}
            />
            <ReminderPicker
              anchorEl={reminderAnchorEl}
              onClose={handleReminderClose}
              onReminderSelect={handleReminderSelect}
              currentReminder={noteData.reminder ?? undefined}
            />
            {children}
          </NoteUIContext.Provider>
        </NoteActionsContext.Provider>
      </NoteDataContext.Provider>
    </UpdateNoteContext.Provider>
  );
};

export default UpdateNoteProvider;
