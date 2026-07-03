import { UpdateCollaboratorType } from "@types/notetypes";

export type UserDetailsType = {
  id: number;
  fullName: string;
  email: string;
  status: "ACTIVE" | "INACTIVE";
  role: number;
  createdAt: string;
  updatedAt: string;
  profilePicture: string | null;
};

export type UsersInitialStateType = {
  collaboratorCreateLoading: boolean;
  collaboratorCreateError: string;
  usersFetchLoading: boolean;
  usersFetchError: string;
};

export type UsersStoreInitialStateType = UsersInitialStateType & {
  existingCollaborator: UpdateCollaboratorType;
  collaboratorArray: UpdateCollaboratorType[];
  newCollaboratorArray: UpdateCollaboratorType[];
  currentCollaborator: CreateCollaboratorType;
  allUsers: UserDetailsType[];
};

export type DisplayCollaboratorTypes = {
  collaborator: UpdateCollaboratorType;
  onCollabClick: (event: React.MouseEvent<HTMLButtonElement>) => void;
};
