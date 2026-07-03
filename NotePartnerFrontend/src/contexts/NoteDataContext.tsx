import { NoteDataContextType } from "global";
import { createContext } from "react";
import { initialUserDetails } from "utility/reduxutils/authUtils";
import { initialNoteValue } from "utility/reduxutils/noteUtils";
import { NoteCardType, SidebarMenus } from "utility/miscsUtils";

const defaultNoteDataContext: NoteDataContextType = {
  loading: true,
  activeCard: NoteCardType.NOTE,
  isUpdateCardActive: false,
  noteData: initialNoteValue,
  isArchived: false,
  loggedInUserData: initialUserDetails,
  isListNote: false,
  activeMenu: SidebarMenus.Notes,
  reminderAnchorEl: null,
  isOpenColorTooltip: false,
  isOpenMoreTooltip: false,
  imageUploading: false,
  imageError: null,
  fetchError: null,
  copySuccess: false,
};

const NoteDataContext = createContext<NoteDataContextType>(defaultNoteDataContext);

export default NoteDataContext;
