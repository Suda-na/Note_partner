import { CreateLabelType } from "@types/labeltypes";
import { Id, ReactNodeHOCProps } from "global";

export type ImageType = {
  image: string[];
};

export type UpdateCollaboratorType = CreateCollaboratorType & Id;

export type CollaboratorPropsType = {
  collaborator: CreateCollaboratorType | UpdateCollaboratorType;
  onRemove?: (email: string) => void;
};

export type CreateCollaboratorType = {
  name: string;
  email: string;
  profilePicture?: string;
};

export type ListItemType = {
  id?: number;
  content: string;
  done: boolean;
  orderIndex: number;
  createdAt: string | null;
  updatedAt: string | null;
};

export type NoteFolderType = {
  id: number;
  name: string;
  parentId: number | null;
  userId: number;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
};

export type CreateNoteFolderType = Omit<NoteFolderType, "id" | "createdAt" | "updatedAt">;

export type UpdateNoteFolderType = Partial<CreateNoteFolderType> & Id;

export type NoteFolderTreeType = NoteFolderType & { children?: NoteFolderTreeType[] };

export type CreateNoteType = {
  title: string;
  content: string;
  images: string[];
  trashed: boolean;
  archived: boolean;
  pinned: boolean;
  color: string;
  reminder: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  listItems: ListItemType[];
  labelSet: CreateLabelType[];
  collaboratorList: CreateCollaboratorType[];
  folderId?: number;
};

export type UpdateNoteType = {
  title: string;
  content: string;
  images: string[];
  trashed: boolean;
  archived: boolean;
  pinned: boolean;
  color: string;
  reminder: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  createdBy: UpdateCollaboratorType;
  updatedBy: UpdateCollaboratorType;
  listItems: ListItemType[];
  labelSet: UpdateLabelType[];
  collaboratorList: UpdateCollaboratorType[];
  folderId?: number;
  // 列表 API 返回的轻量级字段（NoteListDto）
  hasListItems?: boolean;
  hasImages?: boolean;
  contentPreview?: string;
  commonNoteId?: number;
} & Id;

export type UpdateNote = CreateNoteType & Id;

export type NoteCardPropsType = {
  noteCardValues: UpdateNoteType;
};

export type ModalNotePropsType = {
  noteCardValues: UpdateNoteType;
  isUpdateCardActive: boolean;
  handleNoteCardClose: (event: React.MouseEvent<HTMLElement>) => void;
};

export type TakeNoteDetailsType = {
  toggleTakeNoteActive: () => void;
};

export type TakeNoteDetailsPropsType = {
  changeActiveCard: (cardType: NoteCardType) => void;
  toggleTakeNoteActive: () => void;
};

export type CollaboratorCardPropsType = {
  changeActiveCard: (cardType: NoteCardType) => void;
};

export type LabelCardPropsType = {
  changeActiveCard: (cardType: NoteCardType) => void;
};

export type UpdateColorType = {
  noteId: number;
  color: string;
};

interface ColorPaletteProps {
  color: string;
  onChangeColor: (color: string) => void;
}

type ColorCircleProps = {
  colorItem: string;
  colorSelectClass: string;
  onChangeColor: (color: string) => void;
};

export type TakeNotePropsType = {
  onTakeNoteClick: (event?: React.MouseEvent<HTMLElement>) => void;
};

export interface CommonNoteProps extends ReactNodeHOCProps {}

export interface TakeNoteContextType {
  isTakeNoteActive: boolean;
  toggleTakeNoteActive: () => void;
}

export interface TakeNoteContextProps extends ReactNodeHOCProps {}

// Redux Store types for Notes

export type NoteInitialStateType = {
  loading: boolean;
  error: string;
  createdNoteLoading: boolean;
  createdNoteError: string;
  notesByLabelIdLoading: boolean;
  notesByLabelIdError: string;
  noteUpdateLoading: boolean;
  noteUpdateError: string;
};

interface NormalizedNotes {
  notesById: { [id: number]: UpdateNoteType };
  allIds: number[];
  pinnedIds: number[];
  archiveIds: number[];
  othersIds: number[];
  trashIds: number[];
  hasLabelIds: number[];
  hasReminderIds: number[];
}

export type ByIdTransformType = {
  [id: number]: number[];
};

export type NotesPropsType = {
  notes: UpdateNoteType[];
};

export type NoteStoreInitialStateType = NoteInitialStateType & {
  labelId: number;
  createdNoteObject: UpdateNoteType;
  notesById: { [id: number]: UpdateNoteType };
  allIds: number[];
  pinnedIds: number[];
  archiveIds: number[];
  othersIds: number[];
  trashIds: number[];
  hasLabelIds: number[];
  hasReminderIds: number[];
  notesByLabelId: ByIdTransformType;
  currentLabelIds: number[];
  updatedNote: UpdateNoteType;
};

export type AllCategoriesNotesType = {
  pinnedNotes: UpdateNoteType[];
  othersNotes: UpdateNoteType[];
  archivedNotes?: UpdateNoteType[];
};

export type NotesStateType = {
  notes: UpdateNoteType[];
  notesById: { [id: number]: UpdateNoteType };
  pagination?: PaginationStateType;
};

export type PaginationStateType = {
  currentPage: number;
  pageSize: number;
  totalElements: number;
  totalPages: number;
  hasNext: boolean;
};
