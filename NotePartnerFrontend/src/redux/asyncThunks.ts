import { createAsyncThunk } from "@reduxjs/toolkit";
import {
  createLabelForUser,
  deleteLabelForUser,
  getAllLabelsByUser,
  updateLabelForUser,
} from "api/requests/LabelRequests";
import { CreateLabelType, UpdateLabelType } from "labeltypes";
import {
  CreateCollaboratorType,
  CreateNoteType,
  UpdateColorType,
  UpdateNoteType,
} from "notetypes";
import {
  addCollaboratorForNote,
  addLabelInsideNote,
  createNoteForUser,
  deleteCollaboratorForNote,
  deleteLabelInsideNote,
  getAllNotesByLabelIds,
  getAllNotesByUser,
  getAllReminderNotesByUser,
  getNotesByLabel,
  updateArchiveForUserNote,
  updateColorForUserNote,
  updateNoteForUser,
  updatePinForUserNote,
  updateTrashForUserNote,
} from "../api/requests/NoteRequests";
import { checkUserExist, fetchUsers } from "../api/requests/UserRequests";
import { extractErrorMessage } from "../utility/reduxutils/errorUtils";

// 认证相关 thunk 已迁移至 RTK Query（authApi.ts），统一走 baseQueryWithReauth 的 401 自动刷新逻辑。

export const fetchNotes = createAsyncThunk("notes/fetchNotes", (_, { rejectWithValue }) => {
  return getAllNotesByUser()
    .then((response) => response.data.object)
    .catch((error) => {
      return rejectWithValue(extractErrorMessage(error) || "请求失败");
    });
});

export const fetchNotesByLabels = createAsyncThunk(
  "notes/fetchAllLabelNotes",
  (_, { rejectWithValue }) => {
    return getAllNotesByLabelIds()
      .then((response) => response.data.object)
      .catch((error) => {
        return rejectWithValue(extractErrorMessage(error) || "请求失败");
      });
  }
);

export const fetchNotesByLabel = createAsyncThunk(
  "notes/fetchNotesByLabel",
  (labelId: number, { rejectWithValue }) => {
    return getNotesByLabel(labelId)
      .then((response) => response.data.object)
      .catch((error) => {
        return rejectWithValue(extractErrorMessage(error) || "请求失败");
      });
  }
);

export const fetchAllUsers = createAsyncThunk("users/fetchAllUsers", (_, { rejectWithValue }) => {
  return fetchUsers()
    .then((response) => response.data.object)
    .catch((error) => {
      return rejectWithValue(extractErrorMessage(error) || "请求失败");
    });
});

export const checkCollaboratorExist = createAsyncThunk(
  "users/checkCollaboratorExist",
  (collaborator: CreateCollaboratorType, { rejectWithValue }) => {
    return checkUserExist(collaborator)
      .then((response) => response.data.object)
      .catch((error) => {
        return rejectWithValue(extractErrorMessage(error) || "请求失败");
      });
  }
);

export const addCollaborator = createAsyncThunk(
  "users/addCollaborator",
  (
    { collaboratorEmail, noteId }: { collaboratorEmail: string; noteId: number },
    { rejectWithValue }
  ) => {
    return addCollaboratorForNote(collaboratorEmail, noteId)
      .then((response) => response.data.object)
      .catch((error) => {
        // 检测 403 权限错误，返回友好提示
        const status = error?.response?.status;
        if (status === 403) {
          const backendMsg = error?.response?.data?.object || error?.response?.data?.message;
          if (backendMsg && typeof backendMsg === "string") {
            return rejectWithValue(backendMsg);
          }
          return rejectWithValue("仅笔记创建者可以添加协作者");
        }
        return rejectWithValue(extractErrorMessage(error) || "添加协作者失败");
      });
  }
);

export const deleteCollaborator = createAsyncThunk(
  "users/deleteCollaborator",
  (
    { noteId, collaboratorEmail }: { noteId: number; collaboratorEmail: string },
    { rejectWithValue }
  ) => {
    return deleteCollaboratorForNote(noteId, collaboratorEmail)
      .then((response) => response.data.object)
      .catch((error) => {
        // 检测 403 权限错误，返回友好提示
        const status = error?.response?.status;
        if (status === 403) {
          const backendMsg = error?.response?.data?.object || error?.response?.data?.message;
          if (backendMsg && typeof backendMsg === "string") {
            return rejectWithValue(backendMsg);
          }
          return rejectWithValue("仅笔记创建者可以移除协作者");
        }
        return rejectWithValue(extractErrorMessage(error) || "移除协作者失败");
      });
  }
);

export const addLabelToNote = createAsyncThunk(
  "notes/addLabel",
  ({ noteId, labelId }: { noteId: number; labelId: number }, { rejectWithValue }) => {
    return addLabelInsideNote(noteId, labelId)
      .then((response) => response.data.object)
      .catch((error) => {
        return rejectWithValue(extractErrorMessage(error) || "请求失败");
      });
  }
);

export const deleteLabelFromNote = createAsyncThunk(
  "notes/deleteLabel",
  ({ noteId, labelId }: { noteId: number; labelId: number }, { rejectWithValue }) => {
    return deleteLabelInsideNote(noteId, labelId)
      .then((response) => response.data.object)
      .catch((error) => {
        return rejectWithValue(extractErrorMessage(error) || "请求失败");
      });
  }
);

export const createNote = createAsyncThunk(
  "notes/createNote",
  (noteData: CreateNoteType, { rejectWithValue }) => {
    return createNoteForUser(noteData)
      .then((response) => response.data.object)
      .catch((error) => {
        return rejectWithValue(extractErrorMessage(error) || "请求失败");
      });
  }
);

export const updatePinForNote = createAsyncThunk(
  "notes/updatePin",
  (noteId: number, { rejectWithValue }) => {
    return updatePinForUserNote(noteId)
      .then((response) => response.data.object)
      .catch((error) => {
        return rejectWithValue(extractErrorMessage(error) || "请求失败");
      });
  }
);

export const updateNote = createAsyncThunk(
  "notes/update",
  (noteData: UpdateNoteType, { rejectWithValue }) => {
    return updateNoteForUser(noteData)
      .then((response) => response.data.object)
      .catch((error) => {
        return rejectWithValue(extractErrorMessage(error) || "请求失败");
      });
  }
);

export const updateArchiveForNote = createAsyncThunk(
  "notes/updateArchive",
  (noteId: number, { rejectWithValue }) => {
    return updateArchiveForUserNote(noteId)
      .then((response) => response.data.object)
      .catch((error) => {
        return rejectWithValue(extractErrorMessage(error) || "请求失败");
      });
  }
);

export const updateTrashForNote = createAsyncThunk(
  "notes/updateTrash",
  (noteId: number, { rejectWithValue }) => {
    return updateTrashForUserNote(noteId)
      .then((response) => response.data.object)
      .catch((error) => {
        return rejectWithValue(extractErrorMessage(error) || "请求失败");
      });
  }
);

export const updateColorForNote = createAsyncThunk(
  "notes/updateColor",
  (colorDetails: UpdateColorType, { rejectWithValue }) => {
    return updateColorForUserNote(colorDetails)
      .then((response) => response.data.object)
      .catch((error) => {
        return rejectWithValue(extractErrorMessage(error) || "请求失败");
      });
  }
);

export const createLabel = createAsyncThunk(
  "labels/createLabel",
  (labelData: CreateLabelType, { rejectWithValue }) => {
    return createLabelForUser(labelData)
      .then((response) => response.data.object)
      .catch((error) => {
        return rejectWithValue(extractErrorMessage(error) || "请求失败");
      });
  }
);

export const updateLabel = createAsyncThunk(
  "labels/updateLabel",
  (labelData: UpdateLabelType, { rejectWithValue }) => {
    return updateLabelForUser(labelData)
      .then((response) => response.data.object)
      .catch((error) => {
        return rejectWithValue(extractErrorMessage(error) || "请求失败");
      });
  }
);

export const deleteLabel = createAsyncThunk(
  "labels/deleteLabel",
  (id: number, { rejectWithValue }) => {
    return deleteLabelForUser(id)
      .then((response) => response.data.object)
      .catch((error) => {
        return rejectWithValue(extractErrorMessage(error) || "请求失败");
      });
  }
);

export const fetchReminderNotes = createAsyncThunk(
  "reminderNotes/fetchNotes",
  (_, { rejectWithValue }) => {
    return getAllReminderNotesByUser()
      .then((response) => response.data.object)
      .catch((error) => {
        return rejectWithValue(extractErrorMessage(error) || "请求失败");
      });
  }
);

export const fetchLabels = createAsyncThunk("labels/fetchLabels", (_, { rejectWithValue }) => {
  return getAllLabelsByUser()
    .then((response) => response.data.object)
    .catch((error) => {
      return rejectWithValue(extractErrorMessage(error) || "请求失败");
    });
});
