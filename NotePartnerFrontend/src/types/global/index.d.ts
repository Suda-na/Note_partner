import { SerializedError } from "@reduxjs/toolkit";
import { FetchBaseQueryError } from "@reduxjs/toolkit/query";
import { AuthResponse } from "@types/authtypes";
import {
  AllCategoriesNotesType,
  CreateNoteType,
  UpdateNoteType,
} from "@types/notetypes";

export type Id = {
  id: number;
};

export type IconImageType = {
  x: number;
  y: number;
  src: string;
  onClick?: (event: React.MouseEvent<HTMLElement>) => void;
};

export interface ReactNodeHOCProps {
  children: ReactNode;
}
export interface ThemeContextType {
  isDarkMode: boolean;
  toggleTheme: () => void;
}

export interface NoteContextType {
  noteData: CreateNoteType;
  handleChange: (event: {
    target: {
      name: string;
      value: string | boolean | number | string[] | null;
    };
  }) => void;
  changeColorClick: (color: string) => void;
  onCheckboxClick: () => void;
  onDeleteClick: () => void;
  onImageClick: () => void;
  onPinClick: () => void;
  onReminderClick: (event?: React.MouseEvent<HTMLElement>) => void;
  reminderAnchorEl: HTMLElement | null;
  handleReminderClose: () => void;
  handleReminderSelect: (reminder: string) => void;
  resetNoteData: () => void;
  isListNote: boolean;
  onAddListItem: () => void;
  onRemoveListItem: (index: number) => void;
  onToggleListItem: (index: number) => void;
  onChangeListItem: (index: number, content: string) => void;
  imageInputRef: React.RefObject<HTMLInputElement>;
  onImageAddClick: () => void;
  onImageChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onImageRemove: (index: number) => void;
  imageUploading: boolean;
  imageError: string | null;
}

export interface NoteDataContextType {
  loading: boolean;
  activeCard: NoteCardType;
  isUpdateCardActive: boolean;
  noteData: UpdateNoteType;
  isArchived: boolean;
  loggedInUserData: AuthResponse;
  isListNote: boolean;
  activeMenu: string;
  reminderAnchorEl: HTMLElement | null;
  isOpenColorTooltip: boolean;
  isOpenMoreTooltip: boolean;
  imageUploading: boolean;
  imageError: string | null;
  fetchError: string | null;
  copySuccess: boolean;
}

export interface NoteActionsContextType {
  changeActiveCard: (cardType: NoteCardType) => void;
  onModalPinClick: () => void;
  onLabelRemoveClick: (id: number) => void;
  handleChange: (event: {
    target: {
      name: string;
      value: string | boolean | number | string[] | null;
    };
  }) => void;
  handleNoteSubmit: (event: FormEvent<HTMLFormElement>, options?: { closeAfterSave?: boolean }) => void;
  onLabelAddIconClick: () => void;
  onCheckboxIconClick: () => void;
  onAddListItem: () => void;
  onRemoveListItem: (index: number) => void;
  onToggleListItem: (index: number) => void;
  onToggleListItemAndUpdate?: (index: number) => void;
  onChangeListItem: (index: number, content: string) => void;
  changeColorClick: (color: string) => void;
  onDeleteClick: () => void;
  onPermanentDeleteClick: () => void;
  onPinClick: (event: React.MouseEvent<HTMLButtonElement>) => void;
  onCollaboratorClick: (event: React.MouseEvent<HTMLButtonElement>) => void;
  onReminderClick: (event?: React.MouseEvent<HTMLElement>) => void;
  handleReminderClose: () => void;
  handleReminderSelect: (reminder: string) => void;
  onArchiveClick: (event: React.MouseEvent<HTMLButtonElement>) => void;
  onMoreClick: (event: React.MouseEvent<HTMLButtonElement>) => void;
  onImageClick: (event: React.MouseEvent<HTMLButtonElement>) => void;
  handleNoteCardClose: (event: React.MouseEvent<HTMLButtonElement>) => void;
  toggleColorPalette: () => void;
  handleColorTooltipClose: () => void;
  handleColorTooltipOpen: () => void;
  handleMoreTooltipClose: () => void;
  handleMoreTooltipOpen: () => void;
  checkForChange: () => boolean;
  getEditedDate: () => string;
  handleAddLabel: () => void;
  onImageAddClick: () => void;
  onImageChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onImageRemove: (index: number) => void;
  onCopyNote: () => void;
  setCopySuccess: (value: boolean) => void;
}

export interface NoteUIContextType {
  noteRef: React.RefObject<HTMLDivElement>;
  pinIconRef: React.RefObject<HTMLDivElement>;
  iconsRef: React.RefObject<HTMLDivElement>;
  colorPaletteRef: React.RefObject<HTMLDivElement>;
  imageInputRef: React.RefObject<HTMLInputElement>;
}

export interface UpdateNoteContextType extends NoteDataContextType, NoteActionsContextType, NoteUIContextType {}

export interface NoteContextProps extends ReactNodeHOCProps {}

export interface UpdateNoteContextProps extends ReactNodeHOCProps {
  noteCardValues: UpdateNoteType;
}

export interface ThemeContextProps extends ReactNodeHOCProps {}

export type LabelEnum = {
  [key: string]: string;
};

export type GlobalInitialStateType = {
  error: string;
};

export type GlobalStoreInitialStateType = GlobalInitialStateType & {
  activeMenu: string;
  isUpdating: boolean;
  isSideBarCollapsed: boolean;
  isMenuBarCollapsed: boolean;
  isGridView: boolean;
};

type AddLabelIconProps = {
  style?: React.CSSProperties;
};

export type QueryStatesType = {
  notes: AllCategoriesNotesType;
  isLoading: boolean;
  isError: boolean;
  isFetching: boolean;
  error: FetchBaseQueryError | SerializedError | undefined;
};
