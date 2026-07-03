import { UpdateNoteContextType } from "global";
import { createContext } from "react";
import { NoteCardType, SidebarMenus } from "utility/miscsUtils";
import { initialUserDetails } from "utility/reduxutils/authUtils";
import { initialNoteValue } from "utility/reduxutils/noteUtils";

const defaultNoteContext: UpdateNoteContextType = {
  activeCard: NoteCardType.NOTE,
  loading: true,
  changeActiveCard: () => {},
  isUpdateCardActive: false,
  noteRef: {
    current: null,
  },
  pinIconRef: {
    current: null,
  },
  iconsRef: {
    current: null,
  },
  noteData: initialNoteValue,
  loggedInUserData: initialUserDetails,
  onModalPinClick: () => {},
  isListNote: false,
  onLabelRemoveClick: () => {},
  handleChange: () => {},
  handleNoteSubmit: () => {},
  onLabelAddIconClick: () => {},
  onCheckboxIconClick: () => {},
  onAddListItem: () => {},
  onRemoveListItem: () => {},
  onToggleListItem: () => {},
  onChangeListItem: () => {},
  activeMenu: SidebarMenus.Notes,
  changeColorClick: () => {},
  onDeleteClick: () => {},
  onPermanentDeleteClick: () => {},
  colorPaletteRef: {
    current: null,
  },
  onPinClick: () => {},
  onCollaboratorClick: () => {},
  onReminderClick: () => {},
  reminderAnchorEl: null,
  handleReminderClose: () => {},
  handleReminderSelect: () => {},
  onArchiveClick: () => {},
  onMoreClick: () => {},
  onImageClick: () => {},
  toggleColorPalette: () => {},
  handleColorTooltipClose: () => {},
  handleColorTooltipOpen: () => {},
  handleMoreTooltipClose: () => {},
  handleMoreTooltipOpen: () => {},
  isOpenColorTooltip: false,
  isOpenMoreTooltip: false,
  checkForChange: () => false,
  getEditedDate: () => "",
  handleNoteCardClose: () => {},
  handleAddLabel: () => {},
  imageInputRef: { current: null },
  onImageAddClick: () => {},
  onImageChange: () => {},
  onImageRemove: () => {},
  imageUploading: false,
  imageError: null,
  fetchError: null,
  isArchived: false,
  onCopyNote: () => {},
  copySuccess: false,
  setCopySuccess: () => {},
};

const UpdateNoteContext =
  createContext<UpdateNoteContextType>(defaultNoteContext);

export default UpdateNoteContext;
