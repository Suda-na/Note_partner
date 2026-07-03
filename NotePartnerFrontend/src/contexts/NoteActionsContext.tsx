import { NoteActionsContextType } from "global";
import { createContext } from "react";

const defaultNoteActionsContext: NoteActionsContextType = {
  changeActiveCard: () => {},
  onModalPinClick: () => {},
  onLabelRemoveClick: () => {},
  handleChange: () => {},
  handleNoteSubmit: () => {},
  onLabelAddIconClick: () => {},
  onCheckboxIconClick: () => {},
  onAddListItem: () => {},
  onRemoveListItem: () => {},
  onToggleListItem: () => {},
  onChangeListItem: () => {},
  changeColorClick: () => {},
  onDeleteClick: () => {},
  onPermanentDeleteClick: () => {},
  onPinClick: () => {},
  onCollaboratorClick: () => {},
  onReminderClick: () => {},
  handleReminderClose: () => {},
  handleReminderSelect: () => {},
  onArchiveClick: () => {},
  onMoreClick: () => {},
  onImageClick: () => {},
  handleNoteCardClose: () => {},
  toggleColorPalette: () => {},
  handleColorTooltipClose: () => {},
  handleColorTooltipOpen: () => {},
  handleMoreTooltipClose: () => {},
  handleMoreTooltipOpen: () => {},
  checkForChange: () => false,
  getEditedDate: () => "",
  handleAddLabel: () => {},
  onImageAddClick: () => {},
  onImageChange: () => {},
  onImageRemove: () => {},
  onCopyNote: () => {},
  setCopySuccess: () => {},
};

const NoteActionsContext = createContext<NoteActionsContextType>(defaultNoteActionsContext);

export default NoteActionsContext;
