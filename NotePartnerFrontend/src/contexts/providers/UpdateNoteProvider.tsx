import UpdateNoteContext from "contexts/UpdateNoteContext";
import { UpdateNoteContextProps } from "global";
import useNoteCard from "hooks/useNoteCard";
import React, { useCallback } from "react";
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
    handleNoteCardClick,
    activeMenu,
    changeColorClick,
    onDeleteClick,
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
  } = useNoteCard({ noteCardValues });

  const noteContextValue = useCallback(
    () => ({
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
      handleNoteCardClick,
      activeMenu,
      changeColorClick,
      onDeleteClick,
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
    }),
    [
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
      handleNoteCardClick,
      activeMenu,
      changeColorClick,
      onDeleteClick,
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
    ]
  );

  return (
    <UpdateNoteContext.Provider value={noteContextValue()}>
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
        currentReminder={noteData.reminder}
      />
      {children}
    </UpdateNoteContext.Provider>
  );
};

export default UpdateNoteProvider;
