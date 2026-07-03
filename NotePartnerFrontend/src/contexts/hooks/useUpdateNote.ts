import UpdateNoteContext from "contexts/UpdateNoteContext";
import NoteDataContext from "contexts/NoteDataContext";
import NoteActionsContext from "contexts/NoteActionsContext";
import NoteUIContext from "contexts/NoteUIContext";
import { UpdateNoteContextType, NoteDataContextType, NoteActionsContextType, NoteUIContextType } from "global";
import { useContext } from "react";

// 向后兼容：合并所有子 Context
export const useUpdateNote = () =>
  useContext<UpdateNoteContextType>(UpdateNoteContext);

// 选择性订阅：仅订阅数据变化
export const useNoteData = () =>
  useContext<NoteDataContextType>(NoteDataContext);

// 选择性订阅：仅订阅操作函数（回调稳定，不会因数据变化而触发重渲染）
export const useNoteActions = () =>
  useContext<NoteActionsContextType>(NoteActionsContext);

// 选择性订阅：仅订阅 UI 引用（ref 稳定，不会触发重渲染）
export const useNoteUI = () =>
  useContext<NoteUIContextType>(NoteUIContext);
