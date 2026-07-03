import { labelsApi } from "api/labelsApi";
import { notesApi } from "api/notesApi";
import { addNewLabelToNote } from "api/requests/NoteRequests";
import { useUpdateNote } from "contexts/hooks/useUpdateNote";
import { UpdateLabelType } from "labeltypes";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "redux/store";
import { NoteCardType } from "utility/miscsUtils";
import { addLabelToNote, deleteLabelFromNote } from "../redux/asyncThunks";
import {
  deleteLabelInNote,
  insertNewLabelInNote,
  setUpdateLabelArray,
} from "../redux/labels/labelSlice";
import { updateUserNote } from "../redux/notes/noteSlice";

const useModalLabelCard = () => {
  const updateNoteContext = useUpdateNote();

  const dispatch = useDispatch<AppDispatch>();

  const labelsState = labelsApi.endpoints.getAllLabels.useQueryState(undefined);

  const labelArray = useSelector((state: RootState) => state.labels.labelArray);

  const [newLabelName, setNewLabelName] = useState("");

  const handleBackClick = () => {
    updateNoteContext.changeActiveCard(NoteCardType.NOTE);
  };

  const handleCloseClick = () => {
    handleBackClick();
  };

  const handleExcludeLabelClick = (label: UpdateLabelType) => {
    dispatch(
      deleteLabelFromNote({
        noteId: updateNoteContext.noteData.id,
        labelId: label.id,
      })
    ).then(() => {
      dispatch(deleteLabelInNote(label.labelName));
      dispatch(updateUserNote());
      dispatch(notesApi.util.invalidateTags([{ type: "Notes", id: "LIST" }]));
      dispatch(labelsApi.util.invalidateTags(["Labels"]));
    });
  };

  const handleIncludeLabelClick = (label: UpdateLabelType) => {
    dispatch(
      addLabelToNote({
        noteId: updateNoteContext.noteData.id,
        labelId: label.id,
      })
    ).then(() => {
      dispatch(insertNewLabelInNote(label));
      dispatch(updateUserNote());
      dispatch(notesApi.util.invalidateTags([{ type: "Notes", id: "LIST" }]));
      dispatch(labelsApi.util.invalidateTags(["Labels"]));
    });
  };

  const handleNewLabelChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setNewLabelName(event.target.value);
  };

  const handleCreateNewLabel = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedName = newLabelName.trim();
    if (trimmedName === "") return;
    const noteId = updateNoteContext.noteData.id;
    if (noteId == null || typeof noteId !== "number") {
      console.warn("无法创建标签：笔记ID无效", noteId);
      return;
    }
    addNewLabelToNote(noteId, {
      labelName: trimmedName,
      important: false,
    }).then((response) => {
      const noteDto = response.data.object;
      const newLabel = noteDto.labelSet?.[noteDto.labelSet.length - 1];
      if (newLabel) {
        dispatch(insertNewLabelInNote(newLabel));
      }
      dispatch(updateUserNote());
      dispatch(notesApi.util.invalidateTags([{ type: "Notes", id: "LIST" }]));
      dispatch(labelsApi.util.invalidateTags(["Labels"]));
      setNewLabelName("");
    }).catch(() => {
      // 创建失败时保留输入
    });
  };

  useEffect(() => {
    dispatch(setUpdateLabelArray(updateNoteContext.noteData.labelSet));
  }, [dispatch, updateNoteContext.noteData.labelSet]);

  return {
    handleBackClick,
    handleCloseClick,
    labelArray,
    labelsState,
    handleExcludeLabelClick,
    handleIncludeLabelClick,
    newLabelName,
    handleNewLabelChange,
    handleCreateNewLabel,
  };
};

export default useModalLabelCard;
