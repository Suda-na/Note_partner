import { NoteContextType } from "global";
import { createContext } from "react";
import { initialCreateNoteValue } from "utility/reduxutils/noteUtils";

const defaultNoteContext: NoteContextType = {
  noteData: initialCreateNoteValue,
  handleChange: () => {},
  onPinClick: () => {},
  onCheckboxClick: () => {},
  onDeleteClick: () => {},
  onReminderClick: () => {},
  onImageClick: () => {},
  changeColorClick: () => {},
  reminderAnchorEl: null,
  handleReminderClose: () => {},
  handleReminderSelect: () => {},
  resetNoteData: () => {},
  isListNote: false,
  onAddListItem: () => {},
  onRemoveListItem: () => {},
  onToggleListItem: () => {},
  onChangeListItem: () => {},
  imageInputRef: { current: null },
  onImageAddClick: () => {},
  onImageChange: () => {},
  onImageRemove: () => {},
  imageUploading: false,
  imageError: null,
};

const CreateNoteContext = createContext<NoteContextType>(defaultNoteContext);

export default CreateNoteContext;
