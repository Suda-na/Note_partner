import { notesApi } from "api/notesApi";
import EmptyState from "components/common/EmptyState";
import NoLabelledNotesIcon from "components/icons/NoLabelledNotesIcon";
import DisplayNotes from "components/notes/shownotes/DisplayNotes";
import { UpdateNoteType } from "notetypes";
import React, { useMemo } from "react";
import { useDispatch } from "react-redux";
import { useParams } from "react-router-dom";
import { AppDispatch } from "redux/store";
import { getCategorizedNotes } from "utility/reduxutils/noteUtils";
import withNote from "components/notes/withNote";
import { setLoaderState } from "../redux/global/globalSlice";

const LabelNotes = () => {
  const { labelId } = useParams<{ labelId?: string }>();
  const dispatch = useDispatch<AppDispatch>();
  const {
    data: notesCache,
    isLoading: notesCacheLoading,
  } = notesApi.useGetAllNotesQuery();
  const {
    data: notesByLabelsCache,
    isLoading: notesByLabelsLoading,
  } = notesApi.useFetchNotesByLabelsQuery();

  // 从指定标签中获取笔记ID
  const noteIds = useMemo(() => {
    if (!notesByLabelsCache || !labelId) return [];
    return notesByLabelsCache[Number(labelId)] ?? [];
  }, [labelId, notesByLabelsCache]);

  // 从缓存中获取标签对应的笔记列表
  const labelNotes = useMemo(() => {
    if (!notesCache || noteIds.length === 0) return [];
    return noteIds
      .map((id) => notesCache?.notesById[id])
      .filter((note): note is UpdateNoteType => note !== undefined);
  }, [noteIds, notesCache]);

  // 使用 useMemo 替代 state + effect，避免清理函数导致的闪烁
  const categorizedNotes = useMemo(
    () => getCategorizedNotes(labelNotes),
    [labelNotes]
  );

  React.useEffect(() => {
    dispatch(setLoaderState(notesCacheLoading || notesByLabelsLoading));
  }, [dispatch, notesByLabelsLoading, notesCacheLoading]);

  return (
    <div className="container-fluid">
      {categorizedNotes.pinnedNotes?.length > 0 && (
        <>
          <h6 className="pin-heading">已置顶</h6>
          <DisplayNotes notes={categorizedNotes.pinnedNotes} />
        </>
      )}
      <br />
      {categorizedNotes.othersNotes?.length > 0 && (
        <>
          <h6 className="pin-heading">其他</h6>
          <DisplayNotes notes={categorizedNotes.othersNotes} />
        </>
      )}
      <br />
      {categorizedNotes.archivedNotes && categorizedNotes.archivedNotes.length > 0 && (
        <>
          <h6 className="pin-heading">归档</h6>
          <DisplayNotes notes={categorizedNotes.archivedNotes} />
        </>
      )}
      {categorizedNotes.pinnedNotes?.length === 0 &&
        categorizedNotes.othersNotes?.length === 0 &&
        categorizedNotes.archivedNotes?.length === 0 && (
          <EmptyState
            icon={<NoLabelledNotesIcon />}
            title="该标签下还没有笔记"
            description="为笔记添加此标签即可在这里看到"
          />
        )}
    </div>
  );
};

export default withNote(LabelNotes);
