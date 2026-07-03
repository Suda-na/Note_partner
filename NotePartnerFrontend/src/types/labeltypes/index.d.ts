import { Id } from "@types/global";

export type CreateLabelType = {
  labelName: string;
  createdAt: string | null;
  updatedAt: string | null;
  important: boolean;
};

export type LabelSetType = {
  labelArray: CreateLabelType[];
};

export type UpdateLabelType = CreateLabelType & Id;

export type LabelInitialStateType = {
  loading: boolean;
  error: string;
  createdLabelLoading: boolean;
  createdLabelError: string;
  updateLabelLoading: boolean;
  updateLabelError: string;
};

// Redux store types for Labels
export type LabelStoreInitialStateType = LabelInitialStateType & {
  labels: UpdateLabelType[];
  labelArray: UpdateLabelType[];
  newLabelArray: CreateLabelType[];
  createdLabelObject: UpdateLabelType;
  updateLabelObject: UpdateLabelType;
  isDeleted: boolean;
};

export type UpdateLabelCardPropsType = {
  label: UpdateLabelType;
  index: number;
};

export type DisplayLabelTypes = {
  label: UpdateLabelType;
  onLabelRemoveClick?: (id: number) => void;
  readOnly?: boolean;
};
